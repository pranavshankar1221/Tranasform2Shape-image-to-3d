import { auth } from './firebase';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export type JobStatus = 'QUEUED' | 'PREPROCESSING' | 'RECONSTRUCTING' | 'EXPORTING' | 'READY' | 'FAILED';
export type JobEngine = 'triposr_colab' | 'tripo_api_v3';
export type JobResponse = {
  jobId: string;
  status: JobStatus;
  mode: string;
  prompt?: string;
  multiImageViews?: MultiImageView[];
  engine: JobEngine;
  recognition?: {
    objectName?: string;
    category?: string;
    estimatedDimensionsMm?: { length?: number; width?: number; height?: number };
    photoTip?: string;
  };
  warnings: string[];
  meshReport?: {
    triangles?: number;
    components?: number;
    isWatertight?: boolean;
    aiSummary?: string;
  };
  assets: Record<string, string | undefined>;
  error?: string;
  createdAt: string;
};

export type MultiImageView = 'front' | 'left' | 'back' | 'right';

async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extra };
  if (auth?.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
      headers['X-User-Id'] = auth.currentUser.uid;
    } catch {
      // ignore if token fetch fails
    }
  }
  return headers;
}

async function readError(response: Response): Promise<never> {
  const body = await response.json().catch(() => ({}));
  throw new Error(body.error ?? `Request failed (${response.status})`);
}

export async function createJob(
  image: File,
  engine: JobEngine = 'triposr_colab'
): Promise<{ jobId: string; status: JobStatus }> {
  const form = new FormData();
  form.append('image', image);
  form.append('engine', engine);
  const response = await fetch(`${API_URL}/api/jobs`, {
    method: 'POST',
    headers: await authHeaders(),
    body: form,
  });
  if (!response.ok) return readError(response);
  return response.json();
}

export async function createTextJob(
  prompt: string,
  stylePreset?: string,
  engine: JobEngine = 'triposr_colab'
): Promise<{ jobId: string; status: JobStatus }> {
  const form = new FormData();
  form.append('mode', 'text_to_3d');
  form.append('prompt', prompt);
  form.append('engine', engine);
  if (stylePreset) form.append('stylePreset', stylePreset);
  const response = await fetch(`${API_URL}/api/jobs`, {
    method: 'POST',
    headers: await authHeaders(),
    body: form,
  });
  if (!response.ok) return readError(response);
  return response.json();
}

export async function createMultiImageJob(
  images: { file: File; view: MultiImageView }[],
  engine: JobEngine = 'triposr_colab'
): Promise<{ jobId: string; status: JobStatus }> {
  const form = new FormData();
  form.append('mode', 'multi_image');
  form.append('engine', engine);
  form.append('views', JSON.stringify(images.map((image) => image.view)));
  for (const image of images) form.append('images', image.file);
  const response = await fetch(`${API_URL}/api/jobs`, {
    method: 'POST',
    headers: await authHeaders(),
    body: form,
  });
  if (!response.ok) return readError(response);
  return response.json();
}

export function stlDownloadUrl(
  jobId: string,
  dimensions: { length: string; width: string; height: string }
): string {
  const query = new URLSearchParams(dimensions);
  return `${API_URL}/api/jobs/${encodeURIComponent(jobId)}/exports/stl?${query.toString()}`;
}

export function repairedStlDownloadUrl(
  jobId: string,
  dimensions: { length: string; width: string; height: string }
): string {
  const query = new URLSearchParams(dimensions);
  return `${API_URL}/api/jobs/${encodeURIComponent(jobId)}/exports/repaired-stl?${query.toString()}`;
}

export async function sendToOctoPrint(
  jobId: string,
  octoprintUrl: string,
  apiKey: string,
  dimensions: { length: string; width: string; height: string },
  startPrint = false
): Promise<{ message: string }> {
  const response = await fetch(`${API_URL}/api/jobs/${encodeURIComponent(jobId)}/print`, {
    method: 'POST',
    headers: await authHeaders({ 'content-type': 'application/json' }),
    body: JSON.stringify({ octoprintUrl, apiKey, startPrint, ...dimensions }),
  });
  if (!response.ok) return readError(response);
  return response.json();
}

export function assetDownloadUrl(jobId: string, format: 'glb' | 'obj-zip'): string {
  return `${API_URL}/api/jobs/${encodeURIComponent(jobId)}/exports/${format}`;
}

export async function getJob(jobId: string): Promise<JobResponse> {
  const response = await fetch(`${API_URL}/api/jobs/${encodeURIComponent(jobId)}`, {
    headers: await authHeaders(),
  });
  if (!response.ok) return readError(response);
  return response.json();
}

export async function listJobs(): Promise<JobResponse[]> {
  const response = await fetch(`${API_URL}/api/jobs`, {
    headers: await authHeaders(),
  });
  if (!response.ok) return readError(response);
  const data = (await response.json()) as { jobs?: JobResponse[] };
  return Array.isArray(data.jobs) ? data.jobs : [];
}

export async function deleteJob(jobId: string): Promise<void> {
  const response = await fetch(`${API_URL}/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
    headers: await authHeaders(),
  });
  if (!response.ok) return readError(response);
}

export async function downloadAuthenticatedAsset(url: string, filename: string): Promise<void> {
  const response = await fetch(url, {
    headers: await authHeaders(),
  });
  if (!response.ok) return readError(response);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
