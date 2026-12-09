import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;
const getBucket = () => process.env.SUPABASE_BUCKET ?? 'transform2shape-assets';

function storage(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase storage is not configured');
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export async function uploadSource(key: string, file: Express.Multer.File): Promise<void> {
  const { error } = await storage().storage.from(getBucket()).upload(key, file.buffer, { contentType: file.mimetype, upsert: false });
  if (error) throw new Error(`Could not store upload: ${error.message}`);
}

export async function uploadAsset(key: string, data: Buffer, contentType: string): Promise<void> {
  const { error } = await storage().storage.from(getBucket()).upload(key, data, { contentType, upsert: true });
  if (error) throw new Error(`Could not store generated asset: ${error.message}`);
}

export async function downloadAsset(key: string): Promise<Buffer> {
  const { data, error } = await storage().storage.from(getBucket()).download(key);
  if (error) throw new Error(`Could not download asset: ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function removeAsset(key: string): Promise<void> {
  await storage().storage.from(getBucket()).remove([key]);
}

export async function signedAssetUrl(key: string): Promise<string> {
  const ttl = Number(process.env.SIGNED_URL_TTL_SECONDS ?? 900);
  const { data, error } = await storage().storage.from(getBucket()).createSignedUrl(key, ttl);
  if (error || !data?.signedUrl) throw new Error(`Could not create asset URL: ${error?.message ?? 'unknown error'}`);
  return data.signedUrl;
}
