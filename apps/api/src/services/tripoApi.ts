import { Job } from '../models/Job.js';
import { signedAssetUrl, uploadAsset } from './storage.js';

const API_BASE = process.env.TRIPO_API_BASE_URL ?? 'https://openapi.tripo3d.ai/v3';
const MODEL_VERSION = 'v3.5-20261108';
const POLL_INTERVAL_MS = 5_000;
const MAX_POLLS = 120;
const MAX_GLB_BYTES = 100 * 1024 * 1024;

type TripoTask = {
  code?: number;
  message?: string;
  data?: {
    task_id?: string;
    status?: 'queued' | 'running' | 'success' | 'failed' | 'cancelled' | string;
    error_message?: string;
    output?: { model_url?: string };
  };
};

function token(): string {
  const value = process.env.TRIPO_API_KEY?.trim();
  if (!value) throw new Error('Tripo is not configured. Set TRIPO_API_KEY.');
  return value;
}

function headers(): HeadersInit {
  return { authorization: `Bearer ${token()}`, 'content-type': 'application/json' };
}

async function parseResponse(response: Response): Promise<TripoTask> {
  const payload = await response.json().catch(() => ({})) as TripoTask;
  if (!response.ok || (typeof payload.code === 'number' && payload.code !== 0)) {
    throw new Error(payload.message || `Tripo API request failed (${response.status}).`);
  }
  return payload;
}

async function submitImageTask(sourceUrl: string): Promise<string> {
  const response = await fetch(`${API_BASE}/generation/image-to-model`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      input: sourceUrl,
      model: MODEL_VERSION,
      texture: true,
      pbr: true,
      texture_quality: 'detailed'
    }),
    signal: AbortSignal.timeout(30_000)
  });
  const payload = await parseResponse(response);
  if (!payload.data?.task_id) throw new Error('Tripo did not return a task id.');
  return payload.data.task_id;
}

async function pollTask(taskId: string): Promise<string> {
  for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
    const response = await fetch(`${API_BASE}/tasks/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${token()}` },
      signal: AbortSignal.timeout(20_000)
    });
    const payload = await parseResponse(response);
    const task = payload.data;
    if (task?.status === 'success' && task.output?.model_url) return task.output.model_url;
    if (['failed', 'cancelled', 'banned', 'expired'].includes(task?.status ?? '')) {
      throw new Error(task?.error_message || `Tripo task ended with status ${task?.status}.`);
    }
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error('Tripo generation timed out while waiting for the model.');
}

async function downloadGlb(url: string): Promise<Buffer> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Tripo returned an insecure model URL.');
  const response = await fetch(parsed, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Could not retrieve the generated model (${response.status}).`);
  const declaredSize = Number(response.headers.get('content-length') ?? 0);
  if (declaredSize > MAX_GLB_BYTES) throw new Error('Generated model exceeds the 100 MB download limit.');
  const model = Buffer.from(await response.arrayBuffer());
  if (model.length > MAX_GLB_BYTES || model.length < 12 || model.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error('Tripo returned an invalid or oversized GLB file.');
  }
  return model;
}

async function generateClaimedJob(jobId: string, sourceKey: string): Promise<void> {
  try {
    const sourceUrl = await signedAssetUrl(sourceKey);
    const taskId = await submitImageTask(sourceUrl);
    await Job.updateOne({ _id: jobId }, { $set: { tripoTaskId: taskId } });
    const modelUrl = await pollTask(taskId);
    const modelData = await downloadGlb(modelUrl);
    const glbKey = `jobs/${jobId}/exports/mesh.glb`;
    await uploadAsset(glbKey, modelData, 'model/gltf-binary');
    await Job.updateOne(
      { _id: jobId, status: 'RECONSTRUCTING', engine: 'tripo_api_v3' },
      { $set: { status: 'READY', 'assets.glbKey': glbKey, 'workerLease.expiresAt': new Date(), updatedAt: new Date() } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Tripo generation failed.';
    console.error(`Tripo generation failed for job ${jobId}: ${message}`);
    await Job.updateOne(
      { _id: jobId, engine: 'tripo_api_v3', status: { $in: ['QUEUED', 'RECONSTRUCTING'] } },
      { $set: { status: 'FAILED', error: message.slice(0, 1000), updatedAt: new Date() } }
    );
  }
}

export async function startStudioGeneration(jobId: string): Promise<void> {
  const job = await Job.findOneAndUpdate(
    { _id: jobId, status: 'QUEUED', engine: 'tripo_api_v3' },
    { $set: { status: 'RECONSTRUCTING', 'workerLease.workerId': 'tripo_api_studio', 'workerLease.expiresAt': new Date(Date.now() + 60_000) }, $inc: { 'workerLease.attempt': 1 } },
    { new: true }
  ).lean();
  if (job?.assets?.sourceKey) await generateClaimedJob(jobId, job.assets.sourceKey);
}

export function scheduleColabFallback(jobId: string, sourceKey: string): void {
  const delay = Number(process.env.COLAB_FALLBACK_TIMEOUT_MS ?? 15_000);
  const timer = setTimeout(() => {
    void (async () => {
      const cutoff = new Date(Date.now() - delay);
      const claimed = await Job.findOneAndUpdate(
        { _id: jobId, status: 'QUEUED', engine: 'triposr_colab', createdAt: { $lte: cutoff } },
        {
          $set: { status: 'RECONSTRUCTING', engine: 'tripo_api_v3', 'workerLease.workerId': 'tripo_api_fallback', 'workerLease.expiresAt': new Date(Date.now() + 60_000) },
          $inc: { 'workerLease.attempt': 1 }
        },
        { new: true }
      ).lean();
      if (claimed) await generateClaimedJob(jobId, sourceKey);
    })().catch(error => console.error(`Could not schedule Tripo fallback for job ${jobId}:`, error));
  }, delay);
  timer.unref?.();
}
