export type Recognition = {
  objectName: string;
  category: string;
  estimatedDimensionsMm: { length: number; width: number; height: number };
  photoTip: string;
};

export type MeshReport = {
  triangles?: number;
  components?: number;
  isWatertight?: boolean;
};

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const recognitionSchema = {
  type: 'object',
  properties: {
    objectName: { type: 'string', description: 'Short, common name of the primary object.' },
    category: { type: 'string', description: 'Broad product category.' },
    estimatedDimensionsMm: {
      type: 'object',
      properties: {
        length: { type: 'number', description: 'Approximate longest horizontal dimension in millimeters.' },
        width: { type: 'number', description: 'Approximate shorter horizontal dimension in millimeters.' },
        height: { type: 'number', description: 'Approximate vertical dimension in millimeters.' }
      },
      required: ['length', 'width', 'height']
    },
    photoTip: { type: 'string', description: 'One brief practical suggestion for improving the photo for 3D reconstruction.' }
  },
  required: ['objectName', 'category', 'estimatedDimensionsMm', 'photoTip']
};

const summarySchema = {
  type: 'object',
  properties: { readinessSummary: { type: 'string', description: 'Exactly one plain-English sentence for web viewing and 3D printing readiness.' } },
  required: ['readinessSummary']
};

function apiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('Gemini is not configured. Set GEMINI_API_KEY.');
  return key;
}

async function requestStructured<T>(input: unknown[], schema: object): Promise<T> {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const response = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey() },
    body: JSON.stringify({
      model,
      input,
      response_format: { type: 'text', mime_type: 'application/json', schema },
      store: false
    }),
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Gemini request failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  const result = await response.json() as {
    output_text?: string;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  };
  const outputText = result.output_text ?? result.steps
    ?.filter(step => step.type === 'model_output')
    .flatMap(step => step.content ?? [])
    .find(part => part.type === 'text')?.text;
  if (!outputText) throw new Error('Gemini returned no structured text.');
  return JSON.parse(outputText) as T;
}

function validateRecognition(value: Recognition): Recognition {
  const strings = [value?.objectName, value?.category, value?.photoTip];
  const dimensions = value?.estimatedDimensionsMm;
  if (strings.some(item => typeof item !== 'string' || !item.trim()) || !dimensions) {
    throw new Error('Gemini returned incomplete object recognition data.');
  }
  for (const side of ['length', 'width', 'height'] as const) {
    if (typeof dimensions[side] !== 'number' || !Number.isFinite(dimensions[side]) || dimensions[side] <= 0 || dimensions[side] > 100_000) {
      throw new Error('Gemini returned invalid dimension estimates.');
    }
  }
  return {
    objectName: value.objectName.trim().slice(0, 80),
    category: value.category.trim().slice(0, 80),
    estimatedDimensionsMm: dimensions,
    photoTip: value.photoTip.trim().slice(0, 240)
  };
}

export async function recognizeObject(image: Buffer, mimeType: 'image/jpeg' | 'image/png'): Promise<Recognition> {
  const result = await requestStructured<Recognition>([
    {
      type: 'text',
      text: 'Identify the single main physical object in this product photo. Return only the requested JSON. Estimate the object dimensions in millimeters using visual cues and typical real-world object sizes; the image has no calibrated scale, so these are rough estimates, not measurements. Keep the object name and category concise. Give one practical photo tip for clearer 3D reconstruction.'
    },
    { type: 'image', mime_type: mimeType, data: image.toString('base64') }
  ], recognitionSchema);
  return validateRecognition(result);
}

export function fallbackMeshReadiness(report: MeshReport): string {
  const components = report.components ?? 0;
  if (report.isWatertight && components <= 1) {
    return 'This single watertight mesh looks promising for 3D printing; confirm its scale and wall thickness before printing.';
  }
  if (components > 1) {
    return `This model should work for web viewing, but its ${components} disconnected parts may need joining before 3D printing.`;
  }
  return 'This model should work for web viewing, but its open surfaces may need repair before reliable 3D printing.';
}

export async function summarizeMeshReadiness(report: MeshReport): Promise<string> {
  const fallback = fallbackMeshReadiness(report);
  if (!process.env.GEMINI_API_KEY?.trim()) return fallback;
  try {
    const result = await requestStructured<{ readinessSummary?: string }>([
      {
        type: 'text',
        text: `Explain this mesh report in exactly one short, plain-English sentence, distinguishing suitability for web viewing from readiness for 3D printing. Do not claim calibrated scale or wall-thickness checks were performed. Metrics: ${JSON.stringify({ triangles: report.triangles ?? null, components: report.components ?? null, isWatertight: report.isWatertight ?? null })}`
      }
    ], summarySchema);
    const summary = result?.readinessSummary?.trim();
    if (!summary || summary.length > 320 || /[.!?][\s\S]*[.!?]/.test(summary)) return fallback;
    return /[.!?]$/.test(summary) ? summary : `${summary}.`;
  } catch {
    return fallback;
  }
}
