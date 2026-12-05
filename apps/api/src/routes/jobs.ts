import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { Job } from '../models/Job.js';
import { removeAsset, signedAssetUrl, uploadSource } from '../services/storage.js';

export const jobsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1 }, fileFilter: (_req, file, done) => {
  if (['image/jpeg', 'image/png'].includes(file.mimetype)) done(null, true);
  else done(null, false);
} });

jobsRouter.post('/', upload.single('image'), async (req, res, next) => {
  let sourceKey: string | undefined;
  try {
    const file = req.file;
    if (!file) { res.status(400).json({ error: 'An image file is required in the image field.' }); return; }
    const jpeg = file.buffer.length > 2 && file.buffer[0] === 0xff && file.buffer[1] === 0xd8;
    const png = file.buffer.length > 8 && file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if ((file.mimetype === 'image/jpeg' && !jpeg) || (file.mimetype === 'image/png' && !png)) {
      res.status(400).json({ error: 'The uploaded file is not a valid JPG or PNG image.' }); return;
    }
    const job = new Job({ mode: 'single_image', engine: 'triposr_colab', status: 'QUEUED', assets: {} });
    sourceKey = `jobs/${job.id}/source/${randomUUID()}.${file.mimetype === 'image/png' ? 'png' : 'jpg'}`;
    await uploadSource(sourceKey, file);
    job.set('assets.sourceKey', sourceKey);
    await job.save();
    res.status(202).json({ jobId: job.id, status: job.status });
  } catch (error) {
    if (sourceKey) await removeAsset(sourceKey).catch(() => undefined);
    next(error);
  }
});

jobsRouter.get('/:id', async (req, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    const assets: Record<string, string | undefined> = {};
    for (const key of ['sourceKey', 'cutoutKey', 'glbKey', 'objZipKey', 'stlKey', 'repairedStlKey'] as const) {
      const storageKey = job.assets?.[key];
      if (storageKey) assets[key.replace('Key', 'Url')] = await signedAssetUrl(storageKey);
    }
    res.json({ jobId: job._id.toString(), status: job.status, mode: job.mode, engine: job.engine, recognition: job.recognition, warnings: job.warnings, meshReport: job.meshReport, assets, error: job.error, createdAt: job.createdAt });
  } catch (error) { next(error); }
});
