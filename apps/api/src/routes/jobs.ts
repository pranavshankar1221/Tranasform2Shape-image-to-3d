import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { Job } from '../models/Job.js';
import { recognizeObject, summarizeMeshReadiness, type Recognition } from '../services/aiAssistant.js';
import { removeAsset, signedAssetUrl, uploadSource, downloadAsset } from '../services/storage.js';
import { startStudioGeneration, scheduleColabFallback } from '../services/tripoApi.js';
import { scaleStlToDimensions } from '../services/stlScale.js';

export const jobsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 1 }, fileFilter: (_req, file, done) => {
  if (['image/jpeg', 'image/png'].includes(file.mimetype)) done(null, true);
  else done(null, false);
} });

jobsRouter.post('/', upload.single('image'), async (req, res, next) => {
  let sourceKey: string | undefined;
  let jobSaved = false;
  try {
    const file = req.file;
    if (!file) { res.status(400).json({ error: 'An image file is required in the image field.' }); return; }
    const jpeg = file.buffer.length > 2 && file.buffer[0] === 0xff && file.buffer[1] === 0xd8;
    const png = file.buffer.length > 8 && file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if ((file.mimetype === 'image/jpeg' && !jpeg) || (file.mimetype === 'image/png' && !png)) {
      res.status(400).json({ error: 'The uploaded file is not a valid JPG or PNG image.' }); return;
    }
    const engine = req.body.engine === 'tripo_api_v3' ? 'tripo_api_v3' : 'triposr_colab';
    const job = new Job({ mode: 'single_image', engine, status: 'QUEUED', assets: {} });
    sourceKey = `jobs/${job.id}/source/${randomUUID()}.${file.mimetype === 'image/png' ? 'png' : 'jpg'}`;
    await uploadSource(sourceKey, file);
    job.set('assets.sourceKey', sourceKey);
    await job.save();
    jobSaved = true;
    if (engine === 'tripo_api_v3') {
      void startStudioGeneration(job.id).catch(error => console.error(`Could not start Studio job ${job.id}:`, error));
    } else {
      scheduleColabFallback(job.id, sourceKey);
    }
    let recognition: Recognition | undefined;
    try {
      recognition = await recognizeObject(file.buffer, file.mimetype as 'image/jpeg' | 'image/png');
      await Job.updateOne({ _id: job._id }, { $set: { recognition } });
    } catch (error) {
      console.warn(`Object recognition unavailable for job ${job.id}:`, error instanceof Error ? error.message : 'unknown error');
      await Job.updateOne({ _id: job._id }, { $addToSet: { warnings: 'Object recognition is temporarily unavailable; you can still generate the 3D model.' } });
    }
    res.status(202).json({ jobId: job.id, status: job.status, engine: job.engine, recognition });
  } catch (error) {
    if (sourceKey && !jobSaved) await removeAsset(sourceKey).catch(() => undefined);
    next(error);
  }
});

jobsRouter.get('/:id/exports/stl', async (req, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const dimensions = { length: Number(req.query.length), width: Number(req.query.width), height: Number(req.query.height) };
    if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0 || value > 100_000)) {
      res.status(400).json({ error: 'Enter positive length, width, and height values in millimeters.' }); return;
    }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    const stlKey = job.assets?.stlKey;
    if (!stlKey) { res.status(409).json({ error: 'An STL export is not available for this job.' }); return; }
    const sourceStl = await downloadAsset(stlKey);
    const scaledStl = scaleStlToDimensions(sourceStl, dimensions);
    res.setHeader('Content-Type', 'model/stl');
    res.setHeader('Content-Disposition', `attachment; filename="transform2shape-${job._id.toString()}-mm.stl"`);
    res.send(scaledStl);
  } catch (error) { next(error); }
});

jobsRouter.get('/:id/exports/:format(glb|obj-zip)', async (req, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    const format = req.params.format;
    const assetKey = format === 'glb' ? job.assets?.glbKey : job.assets?.objZipKey;
    if (!assetKey) { res.status(409).json({ error: `${format === 'glb' ? 'GLB' : 'OBJ package'} export is not available for this job.` }); return; }
    const data = await downloadAsset(assetKey);
    res.setHeader('Content-Type', format === 'glb' ? 'model/gltf-binary' : 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="transform2shape-${job._id.toString()}.${format === 'glb' ? 'glb' : 'zip'}"`);
    res.send(data);
  } catch (error) { next(error); }
});

jobsRouter.get('/:id', async (req, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    let meshReport = job.meshReport;
    if (meshReport && !meshReport.aiSummary) {
      const aiSummary = await summarizeMeshReadiness(meshReport);
      meshReport = { ...meshReport, aiSummary };
      await Job.updateOne(
        { _id: job._id, 'meshReport.aiSummary': { $exists: false } },
        { $set: { 'meshReport.aiSummary': aiSummary } }
      );
    }
    const assets: Record<string, string | undefined> = {};
    for (const key of ['sourceKey', 'cutoutKey', 'glbKey', 'objZipKey', 'stlKey', 'repairedStlKey'] as const) {
      const storageKey = job.assets?.[key];
      if (storageKey) assets[key.replace('Key', 'Url')] = await signedAssetUrl(storageKey);
    }
    res.json({ jobId: job._id.toString(), status: job.status, mode: job.mode, engine: job.engine, recognition: job.recognition, warnings: job.warnings, meshReport, assets, error: job.error, createdAt: job.createdAt });
  } catch (error) { next(error); }
});
