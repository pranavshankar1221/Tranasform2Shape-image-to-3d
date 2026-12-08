import { createPublicKey, createVerify } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;
let warnedUnconfigured = false;

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

function isPlaceholder(val: string): boolean {
  return (
    !val ||
    val === 'your-project-id' ||
    val.startsWith('your_') ||
    val.includes('<')
  );
}

function resolveFirebaseProjectId(): string {
  const candidate =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    '';
  return isPlaceholder(candidate) ? '' : candidate;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const seconds = match ? Number(match[1]) : 3600;
  return Number.isFinite(seconds) && seconds > 60 ? seconds : 3600;
}

async function getFirebaseCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${response.status})`);
  }
  const certs = (await response.json()) as Record<string, string>;
  const maxAge = parseMaxAgeSeconds(response.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAt: now + maxAge * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

interface FirebaseTokenHeader {
  alg?: string;
  kid?: string;
}

interface FirebaseTokenPayload {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  auth_time?: number;
}

export async function verifyFirebaseIdToken(token: string, projectId: string): Promise<string> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<FirebaseTokenHeader>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token algorithm or missing key id.');
  }

  let certs = await getFirebaseCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebaseCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Firebase signing key was not found.');
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(signatureB64, 'base64url');
  const publicKey = createPublicKey(certPem);
  if (!verifier.verify(publicKey, signature)) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const payload = decodeBase64UrlJson<FirebaseTokenPayload>(payloadB64);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Firebase token missing subject userId.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
    throw new Error('Firebase session token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSeconds + 300) {
    throw new Error('Firebase token issued-at timestamp is invalid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSeconds + 300) {
    throw new Error('Firebase token auth_time is invalid.');
  }

  return payload.sub;
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const projectId = resolveFirebaseProjectId();
  const authHeader = req.header('authorization')?.trim() ?? '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = bearerMatch?.[1]?.trim();

  if (!projectId) {
    if (process.env.NODE_ENV === 'production') {
      res.status(500).json({ error: 'FIREBASE_PROJECT_ID is not configured on the API server.' });
      return;
    }
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.warn(
        '[auth] FIREBASE_PROJECT_ID is not set; using development X-User-Id fallback. Set FIREBASE_PROJECT_ID in apps/api/.env for real Firebase token verification.'
      );
    }
    const devUser = req.header('x-user-id')?.trim();
    req.userId = devUser || 'local-dev-user';
    next();
    return;
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  try {
    req.userId = await verifyFirebaseIdToken(token, projectId);
    next();
  } catch (error) {
    res.status(401).json({
      error: error instanceof Error ? error.message : 'Invalid or expired authentication token.',
    });
  }
}
