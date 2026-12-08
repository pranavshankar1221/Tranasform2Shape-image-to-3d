import { lookup } from 'node:dns/promises';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';

function ipv4Number(address: string): number | undefined {
  if (isIP(address) !== 4) return undefined;
  return address.split('.').reduce((value, part) => (value << 8) + Number(part), 0) >>> 0;
}

function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const ip = ipv4Number(address)!;
    const first = ip >>> 24;
    const second = (ip >>> 16) & 255;
    return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
  }
  if (version === 6) {
    const normalized = address.toLowerCase().split('%')[0];
    if (normalized.startsWith('::ffff:')) return isPrivateAddress(normalized.slice(7));
    return normalized.startsWith('fc') || normalized.startsWith('fd');
  }
  return false;
}

function safeFilename(name: string): string {
  return name.replace(/[^\w.-]/g, '_').slice(0, 100) || 'transform2shape-repaired.stl';
}

export async function uploadStlToOctoPrint(
  baseUrl: string,
  apiKey: string,
  filename: string,
  stl: Buffer,
  startPrint = false
): Promise<unknown> {
  let target: URL;
  try { target = new URL(baseUrl); } catch { throw new Error('Enter a valid OctoPrint URL, such as http://octopi.local.'); }
  if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password || target.search || target.hash) {
    throw new Error('Use an HTTP(S) OctoPrint base URL without credentials, query parameters, or a fragment.');
  }
  if (!apiKey.trim() || apiKey.length > 256) throw new Error('Enter a valid OctoPrint API key.');
  if (stl.length > 100 * 1024 * 1024) throw new Error('The STL is too large to send to OctoPrint (100 MB maximum).');

  const hostname = target.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(hostname)
    ? [{ address: hostname, family: isIP(hostname) as 4 | 6 }]
    : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(result => !isPrivateAddress(result.address))) {
    throw new Error('For safety, OctoPrint must resolve to a private network address.');
  }

  const boundary = `----Transform2Shape${randomUUID().replace(/-/g, '')}`;
  const fileName = safeFilename(filename);
  const fileHeader = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: model/stl\r\n\r\n`);
  const printFlag = startPrint ? 'true' : 'false';
  const tail = Buffer.from(
    `\r\n--${boundary}\r\nContent-Disposition: form-data; name="select"\r\n\r\n${printFlag}\r\n--${boundary}\r\nContent-Disposition: form-data; name="print"\r\n\r\n${printFlag}\r\n--${boundary}--\r\n`
  );
  const body = Buffer.concat([fileHeader, stl, tail]);

  const transport = target.protocol === 'https:' ? https : http;
  const firstAddress = addresses[0];
  const destinationPath = `${target.pathname.replace(/\/+$/, '')}/api/files/local`;
  return new Promise((resolve, reject) => {
    const request = transport.request({
      protocol: target.protocol,
      hostname: firstAddress.address,
      family: firstAddress.family,
      port: target.port || undefined,
      path: destinationPath,
      method: 'POST',
      headers: {
        host: target.host,
        'x-api-key': apiKey.trim(),
        'content-type': `multipart/form-data; boundary=${boundary}`,
        'content-length': body.length,
      },
      ...(target.protocol === 'https:' ? { servername: hostname } : {}),
    }, response => {
      const chunks: Buffer[] = [];
      let total = 0;
      response.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total <= 1024 * 1024) chunks.push(chunk);
      });
      response.on('end', () => {
        const responseText = Buffer.concat(chunks).toString('utf8');
        if ((response.statusCode ?? 500) < 200 || (response.statusCode ?? 500) >= 300) {
          let message: string | undefined;
          try {
            const payload = JSON.parse(responseText) as { error?: string; message?: string };
            message = payload.error ?? payload.message;
          } catch { /* Keep the generic status-based message for non-JSON errors. */ }
          reject(new Error(message?.replaceAll(apiKey.trim(), '[redacted]') || `OctoPrint rejected the upload (HTTP ${response.statusCode ?? 500}).`));
          return;
        }
        resolve({ uploaded: true });
      });
    });
    request.setTimeout(25_000, () => request.destroy(new Error('OctoPrint did not respond before the upload timed out.')));
    request.on('error', error => reject(new Error(`Could not reach OctoPrint: ${error.message}`)));
    request.end(body);
  });
}
