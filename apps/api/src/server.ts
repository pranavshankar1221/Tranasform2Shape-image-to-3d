import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { jobsRouter } from './routes/jobs.js';

const moduleDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: [resolve(moduleDir, '../.env'), resolve(moduleDir, '../../.env')] });

const app = express();
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/jobs', jobsRouter);
const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error('[API ERROR]', error);
  const status = error instanceof multer.MulterError ? 400 : 500;
  res.status(status).json({ error: status === 500 ? 'The request could not be completed.' : error.message });
};
app.use(errors);

const port = Number(process.env.PORT ?? 4000);
await mongoose.connect(process.env.MONGODB_URI ?? '');
app.listen(port, () => console.log(`Transform2Shape API listening on ${port}`));
