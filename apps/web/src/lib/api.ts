const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export type JobStatus = 'QUEUED' | 'PREPROCESSING' | 'RECONSTRUCTING' | 'EXPORTING' | 'READY' | 'FAILED';
export type JobResponse = {
  jobId: string;
  status: JobStatus;
  mode: string;
  engine: string;
  recognition?: { objectName?: string; category?: string; estimatedDimensionsMm?: { length?: number; width?: number; height?: number }; photoTip?: string };
  warnings: string[];
  meshReport?: { triangles?: number; components?: number; isWatertight?: boolean; aiSummary?: string };
  assets: Record<string, string | undefined>;
  error?: string;
  createdAt: string;
};

async function readError(response: Response): Promise<never> {
  const body = await response.json().catch(() => ({}));
  throw new Error(body.error ?? `Request failed (${response.status})`);
}

export async function createJob(image: File): Promise<{ jobId: string; status: JobStatus }> {
  const form = new FormData();
  form.append('image', image);
  const response = await fetch(`${API_URL}/api/jobs`, { method: 'POST', body: form });
  if (!response.ok) return readError(response);
  return response.json();
}

export async function getJob(jobId: string): Promise<JobResponse> {
  const response = await fetch(`${API_URL}/api/jobs/${encodeURIComponent(jobId)}`);
  if (!response.ok) return readError(response);
  return response.json();
}
