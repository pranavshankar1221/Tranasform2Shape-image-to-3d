import { Schema, model } from 'mongoose';

const jobSchema = new Schema({
  userId: { type: String, index: true },
  mode: { type: String, enum: ['single_image', 'multi_image', 'text_to_3d'], default: 'single_image', required: true },
  engine: { type: String, enum: ['triposr_colab', 'tripo_api_v3'], default: 'triposr_colab', required: true },
  status: { type: String, enum: ['QUEUED', 'PREPROCESSING', 'RECONSTRUCTING', 'EXPORTING', 'READY', 'FAILED'], default: 'QUEUED', required: true },
  assets: { sourceKey: String, sourceKeys: [String], cutoutKey: String, glbKey: String, objZipKey: String, stlKey: String, repairedStlKey: String },
  prompt: String,
  multiImageViews: [String],
  recognition: { objectName: String, category: String, estimatedDimensionsMm: { length: Number, width: Number, height: Number }, photoTip: String },
  warnings: { type: [String], default: [] },
  meshReport: { triangles: Number, components: Number, isWatertight: Boolean, aiSummary: String },
  workerLease: { workerId: String, attempt: Number, expiresAt: Date },
  tripoTaskId: String,
  error: String
}, { timestamps: { createdAt: true, updatedAt: true }, versionKey: false });

export interface JobDocument {
  _id: unknown;
  userId?: string;
  mode: 'single_image' | 'multi_image' | 'text_to_3d';
  engine: 'triposr_colab' | 'tripo_api_v3';
  status: 'QUEUED' | 'PREPROCESSING' | 'RECONSTRUCTING' | 'EXPORTING' | 'READY' | 'FAILED';
  assets: Record<string, string | undefined>;
  prompt?: string;
  warnings: string[];
  recognition?: Record<string, unknown>;
  meshReport?: Record<string, unknown>;
  workerLease?: Record<string, unknown>;
  tripoTaskId?: string;
  createdAt: Date;
  error?: string;
}

export const Job = model('Job', jobSchema);
