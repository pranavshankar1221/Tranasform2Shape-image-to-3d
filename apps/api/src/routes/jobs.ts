import { randomUUID } from 'node:crypto';
import { Router, type NextFunction, type Response } from 'express';
import multer from 'multer';
import { Job } from '../models/Job.js';
import { recognizeObject, summarizeMeshReadiness, type Recognition } from '../services/aiAssistant.js';
import { removeAsset, signedAssetUrl, uploadSource, downloadAsset } from '../services/storage.js';
import { isTripoConfigured, startTripoGeneration, scheduleColabFallback } from '../services/tripoApi.js';
import { scaleStlToDimensions } from '../services/stlScale.js';
import { uploadStlToOctoPrint } from '../services/octoprint.js';
import { requireFirebaseAuth, type AuthenticatedRequest } from '../middleware/firebaseAuth.js';

export const jobsRouter = Router();
jobsRouter.use(requireFirebaseAuth);

function canAccessJob(jobUserId: string | null | undefined, requestUserId: string | undefined): boolean {
  if (!requestUserId) return false;
  if (!jobUserId) return requestUserId === 'local-dev-user';
  return jobUserId === requestUserId;
}

function serializeJobSummary(
  job: {
    _id: { toString(): string };
    status: string;
    mode: string;
    engine: string;
    prompt?: string | null;
    multiImageViews?: string[];
    recognition?: unknown;
    warnings?: string[];
    meshReport?: unknown;
    error?: string | null;
    createdAt: Date;
  },
  assets: Record<string, string | undefined>
) {
  return {
    jobId: job._id.toString(),
    status: job.status,
    mode: job.mode,
    engine: job.engine,
    prompt: job.prompt,
    multiImageViews: job.multiImageViews,
    recognition: job.recognition,
    warnings: job.warnings ?? [],
    meshReport: job.meshReport,
    assets,
    error: job.error,
    createdAt: job.createdAt,
  };
}
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 4 }, fileFilter: (_req, file, done) => {
  if (['image/jpeg', 'image/png'].includes(file.mimetype)) done(null, true);
  else done(null, false);
} });

jobsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const jobs = await Job.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50).lean();
    const payload = await Promise.all(
      jobs.map(async (job) => {
        const assets: Record<string, string | undefined> = {};
        for (const key of ['sourceKey', 'glbKey', 'objZipKey', 'stlKey', 'repairedStlKey'] as const) {
          const storageKey = job.assets?.[key];
          if (storageKey) assets[key.replace('Key', 'Url')] = await signedAssetUrl(storageKey);
        }
        return serializeJobSummary(job, assets);
      })
    );
    res.json({ jobs: payload });
  } catch (error) { next(error); }
});

jobsRouter.post('/', upload.any(), async (req: AuthenticatedRequest, res, next) => {
  const uploadedKeys: string[] = [];
  let jobSaved = false;
  try {
    const files = (req.files ?? []) as Express.Multer.File[];
    const mode = req.body.mode === 'text_to_3d' || req.body.mode === 'multi_image' ? req.body.mode : 'single_image';
    const rawPrompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';
    const stylePreset = typeof req.body.stylePreset === 'string' ? req.body.stylePreset.trim().slice(0, 60) : '';
    const prompt = stylePreset && mode === 'text_to_3d' ? `${rawPrompt} (${stylePreset} style)`.slice(0, 1000) : rawPrompt;
    if (mode === 'text_to_3d' && (rawPrompt.length < 4 || prompt.length > 1000)) {
      res.status(400).json({ error: 'Describe your model in 4 to 1000 characters.' }); return;
    }
    if (mode === 'text_to_3d' && files.length) { res.status(400).json({ error: 'Text-to-3D jobs cannot include image uploads.' }); return; }
    if (mode === 'single_image' && (files.length !== 1 || files[0].fieldname !== 'image')) {
      res.status(400).json({ error: 'An image file is required in the image field.' }); return;
    }
    if (mode === 'multi_image' && (files.length < 2 || files.length > 4 || files.some(file => file.fieldname !== 'images'))) {
      res.status(400).json({ error: 'Add 2 to 4 JPG or PNG images for multi-image generation.' }); return;
    }
    let views: string[] = [];
    if (mode === 'multi_image') {
      try { const parsed: unknown = JSON.parse(req.body.views ?? '[]'); views = Array.isArray(parsed) ? parsed as string[] : []; } catch { views = []; }
      const validViews = ['front', 'left', 'back', 'right'];
      if (views.length !== files.length || !views.includes('front') || views.some((view, index) => !validViews.includes(view) || views.indexOf(view) !== index)) {
        res.status(400).json({ error: 'Select a front view and a different angle for each additional image.' }); return;
      }
    }
    for (const file of files) {
      const jpeg = file.buffer.length > 2 && file.buffer[0] === 0xff && file.buffer[1] === 0xd8;
      const png = file.buffer.length > 8 && file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      if ((file.mimetype === 'image/jpeg' && !jpeg) || (file.mimetype === 'image/png' && !png)) {
        res.status(400).json({ error: 'An uploaded file is not a valid JPG or PNG image.' }); return;
      }
    }
    const tripoReady = isTripoConfigured();
    const requestedEngine = typeof req.body.engine === 'string' ? req.body.engine : '';
    const engine =
      tripoReady &&
      (requestedEngine === 'tripo_api_v3' ||
        (mode !== 'single_image' && requestedEngine !== 'triposr_colab'))
        ? 'tripo_api_v3'
        : 'triposr_colab';
    const job = new Job({ userId: req.userId, mode, engine, status: 'QUEUED', assets: {}, ...(mode === 'text_to_3d' ? { prompt } : {}), ...(mode === 'multi_image' ? { multiImageViews: views } : {}) });
    const sourceKeys: string[] = [];
    for (const file of files) {
      const key = `jobs/${job.id}/source/${randomUUID()}.${file.mimetype === 'image/png' ? 'png' : 'jpg'}`;
      await uploadSource(key, file);
      uploadedKeys.push(key);
      sourceKeys.push(key);
    }
    if (sourceKeys[0]) job.set('assets.sourceKey', sourceKeys[0]);
    if (sourceKeys.length) job.set('assets.sourceKeys', sourceKeys);
    await job.save();
    jobSaved = true;
    if (engine === 'tripo_api_v3') {
      void startTripoGeneration(job.id).catch(error => console.error(`Could not start Tripo job ${job.id}:`, error));
    } else {
      scheduleColabFallback(job.id, sourceKeys[0]);
    }
    let recognition: Recognition | undefined;
    try {
      if (files[0]) recognition = await recognizeObject(files[0].buffer, files[0].mimetype as 'image/jpeg' | 'image/png');
      if (recognition) {
      await Job.updateOne({ _id: job._id }, { $set: { recognition } });
      }
    } catch (error) {
      console.warn(`Object recognition unavailable for job ${job.id}:`, error instanceof Error ? error.message : 'unknown error');
      await Job.updateOne({ _id: job._id }, { $addToSet: { warnings: 'Object recognition is temporarily unavailable; you can still generate the 3D model.' } });
    }
    res.status(202).json({ jobId: job.id, status: job.status, engine: job.engine, recognition });
  } catch (error) {
    if (!jobSaved) await Promise.all(uploadedKeys.map(key => removeAsset(key).catch(() => undefined)));
    next(error);
  }
});

jobsRouter.get('/:id/exports/repaired-stl', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const dimensions = { length: Number(req.query.length), width: Number(req.query.width), height: Number(req.query.height) };
    if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0 || value > 100_000)) {
      res.status(400).json({ error: 'Enter positive length, width, and height values in millimeters.' }); return;
    }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    const repairedStlKey = job.assets?.repairedStlKey;
    if (!repairedStlKey) { res.status(409).json({ error: 'A repaired STL is not available for this job.' }); return; }
    const repairedStl = scaleStlToDimensions(await downloadAsset(repairedStlKey), dimensions);
    res.setHeader('Content-Type', 'model/stl');
    res.setHeader('Content-Disposition', `attachment; filename="transform2shape-${job._id.toString()}-repaired-mm.stl"`);
    res.send(repairedStl);
  } catch (error) { next(error); }
});

async function handleOctoPrintUpload(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const { octoprintUrl, apiKey, startPrint } = req.body ?? {};
    if (typeof octoprintUrl !== 'string' || typeof apiKey !== 'string') {
      res.status(400).json({ error: 'Enter your OctoPrint URL and API key.' }); return;
    }
    const dimensions = { length: Number(req.body.length), width: Number(req.body.width), height: Number(req.body.height) };
    if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0 || value > 100_000)) {
      res.status(400).json({ error: 'Enter positive length, width, and height values in millimeters.' }); return;
    }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    const stlKey = job.assets?.repairedStlKey ?? job.assets?.stlKey;
    if (!stlKey) { res.status(409).json({ error: 'An STL export is not available for this job.' }); return; }
    const scaledStl = scaleStlToDimensions(await downloadAsset(stlKey), dimensions);
    const shouldStart = startPrint === true;
    let result: unknown;
    try {
      result = await uploadStlToOctoPrint(
        octoprintUrl,
        apiKey,
        `transform2shape-${job._id.toString()}.stl`,
        scaledStl,
        shouldStart
      );
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : 'The OctoPrint upload failed.' });
      return;
    }
    res.status(201).json({
      message: shouldStart
        ? 'STL uploaded to OctoPrint local files and print job started.'
        : 'STL uploaded to OctoPrint local files. Printing was not started.',
      result,
    });
  } catch (error) { next(error); }
}

jobsRouter.post('/:id/print', handleOctoPrintUpload);
jobsRouter.post('/:id/printer/octoprint', handleOctoPrintUpload);

jobsRouter.get('/:id/exports/stl', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const dimensions = { length: Number(req.query.length), width: Number(req.query.width), height: Number(req.query.height) };
    if (Object.values(dimensions).some(value => !Number.isFinite(value) || value <= 0 || value > 100_000)) {
      res.status(400).json({ error: 'Enter positive length, width, and height values in millimeters.' }); return;
    }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    const stlKey = job.assets?.stlKey;
    if (!stlKey) { res.status(409).json({ error: 'An STL export is not available for this job.' }); return; }
    const sourceStl = await downloadAsset(stlKey);
    const scaledStl = scaleStlToDimensions(sourceStl, dimensions);
    res.setHeader('Content-Type', 'model/stl');
    res.setHeader('Content-Disposition', `attachment; filename="transform2shape-${job._id.toString()}-mm.stl"`);
    res.send(scaledStl);
  } catch (error) { next(error); }
});

jobsRouter.get('/:id/exports/:format(glb|obj-zip)', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    const format = req.params.format;
    const assetKey = format === 'glb' ? job.assets?.glbKey : job.assets?.objZipKey;
    if (!assetKey) { res.status(409).json({ error: `${format === 'glb' ? 'GLB' : 'OBJ package'} export is not available for this job.` }); return; }
    const data = await downloadAsset(assetKey);
    res.setHeader('Content-Type', format === 'glb' ? 'model/gltf-binary' : 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="transform2shape-${job._id.toString()}.${format === 'glb' ? 'glb' : 'zip'}"`);
    res.send(data);
  } catch (error) { next(error); }
});

jobsRouter.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    const keysToRemove = new Set<string>(
      [
        job.assets?.sourceKey,
        ...(job.assets?.sourceKeys ?? []),
        job.assets?.cutoutKey,
        job.assets?.glbKey,
        job.assets?.objZipKey,
        job.assets?.stlKey,
        job.assets?.repairedStlKey,
      ].filter((key): key is string => typeof key === 'string' && key.length > 0)
    );
    await Promise.all([...keysToRemove].map((key) => removeAsset(key).catch(() => undefined)));
    await Job.deleteOne({ _id: job._id });
    res.json({ deleted: true, jobId: req.params.id });
  } catch (error) { next(error); }
});

jobsRouter.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) { res.status(400).json({ error: 'Invalid job id.' }); return; }
    const job = await Job.findById(req.params.id).lean();
    if (!job) { res.status(404).json({ error: 'Job not found.' }); return; }
    if (!canAccessJob(job.userId, req.userId)) { res.status(403).json({ error: 'You do not have access to this project.' }); return; }
    let meshReport = job.meshReport;
    if (meshReport && !meshReport.aiSummary) {
      // Mongoose lean results preserve nullable schema values, while the AI
      // helper consumes optional values. Normalize nulls at this boundary.
      const normalizedReport = {
        triangles: meshReport.triangles ?? undefined,
        components: meshReport.components ?? undefined,
        isWatertight: meshReport.isWatertight ?? undefined
      };
      const aiSummary = await summarizeMeshReadiness(normalizedReport);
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
    res.json({ jobId: job._id.toString(), status: job.status, mode: job.mode, engine: job.engine, prompt: job.prompt, multiImageViews: job.multiImageViews, recognition: job.recognition, warnings: job.warnings, meshReport, assets, error: job.error, createdAt: job.createdAt });
  } catch (error) { next(error); }
});
