import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Box, Check, ChevronDown, CircleHelp, CloudUpload, Download, FileArchive, Layers3, LoaderCircle, Menu, Printer, Rotate3D, Sparkles, TriangleAlert } from 'lucide-react';
import ModelViewer from './components/ModelViewer';
import { assetDownloadUrl, createJob, getJob, stlDownloadUrl, type JobResponse, type JobStatus } from './lib/api';
import './workflow.css';

type Mode = 'draft' | 'studio';
type Screen = 'upload' | 'generate' | 'inspect';
type RecognitionDraft = { objectName: string; category: string; length: string; width: string; height: string };

const stages: { status: JobStatus; title: string; description: string }[] = [
  { status: 'QUEUED', title: 'In the queue', description: 'Your photo is safely uploaded and waiting for a worker.' },
  { status: 'PREPROCESSING', title: 'Preparing your photo', description: 'Isolating the object and checking image quality.' },
  { status: 'RECONSTRUCTING', title: 'Building your 3D shape', description: 'The worker is reconstructing your object from the photo.' },
  { status: 'EXPORTING', title: 'Finishing your model', description: 'Packaging the model and inspection files.' },
];
const statusOrder: JobStatus[] = ['QUEUED', 'PREPROCESSING', 'RECONSTRUCTING', 'EXPORTING', 'READY'];

export default function App() {
  const [mode, setMode] = useState<Mode>('draft');
  const [screen, setScreen] = useState<Screen>('upload');
  const [file, setFile] = useState<File>();
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [job, setJob] = useState<JobResponse>();
  const [jobId, setJobId] = useState('');
  const [error, setError] = useState('');
  const [mobileInspectTab, setMobileInspectTab] = useState<'photo' | 'model'>('model');
  const [recognitionDraft, setRecognitionDraft] = useState<RecognitionDraft>({ objectName: '', category: '', length: '', width: '', height: '' });

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let terminal = false;
      try {
        const fresh = await getJob(jobId);
        if (cancelled) return;
        setJob(fresh);
        setError('');
        if (fresh.status === 'READY') { setScreen('inspect'); terminal = true; }
        else if (fresh.status === 'FAILED') { setError(fresh.error || 'Generation could not be completed.'); terminal = true; }
      } catch {
        if (!cancelled) setError('We could not refresh the job status. Retrying shortly…');
      }
      if (!cancelled && !terminal) timeout = setTimeout(poll, 3000);
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [jobId]);

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const recognition = job?.recognition;
    if (screen !== 'inspect' || !recognition) return;
    setRecognitionDraft({
      objectName: recognition.objectName ?? '',
      category: recognition.category ?? '',
      length: recognition.estimatedDimensionsMm?.length?.toString() ?? '',
      width: recognition.estimatedDimensionsMm?.width?.toString() ?? '',
      height: recognition.estimatedDimensionsMm?.height?.toString() ?? ''
    });
  }, [job?.jobId, screen]);

  const pick = (candidate?: File) => {
    if (!candidate) return;
    if (!['image/jpeg', 'image/png'].includes(candidate.type)) { setError('Choose a JPG or PNG image.'); return; }
    if (candidate.size > 12 * 1024 * 1024) { setError('That image is over 12 MB. Choose a smaller file.'); return; }
    setError('');
    setFile(candidate);
  };

  const startGeneration = async () => {
    if (!file || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const created = await createJob(file, mode === 'studio' ? 'tripo_api_v3' : 'triposr_colab');
      setJobId(created.jobId);
      setJob(undefined);
      setScreen('generate');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload your photo. Please try again.');
    } finally { setSubmitting(false); }
  };

  const startOver = () => {
    setJobId('');
    setJob(undefined);
    setError('');
    setScreen('upload');
  };

  const activeIndex = job ? statusOrder.indexOf(job.status) : 0;

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#workspace" onClick={startOver}><span className="brand-mark"><Layers3 size={18} /></span><span>transform<span className="brand-light">2shape</span></span></a><nav className="top-nav"><a className="nav-active" href="#workspace">Workspace</a><a href="#how">How it works</a></nav><div className="top-actions"><button className="help-button" aria-label="Help"><CircleHelp size={18} /></button><button className="avatar" aria-label="Account">A</button><button className="mobile-menu" aria-label="Menu"><Menu size={20} /></button></div></header>

    {screen === 'upload' && <section className="hero" id="workspace"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> YOUR IDEA, IN 3D</div><h1>Make it real.<br /><span>From one photo.</span></h1><p className="hero-desc">Turn a product photo into an editable 3D asset.<br className="desktop-break" /> Inspect it from every angle before you export.</p>
      <div className="mode-switch" aria-label="Choose generation mode"><button onClick={() => setMode('draft')} className={mode === 'draft' ? 'selected' : ''}><Sparkles size={15} /> Draft <span>Local T4</span></button><button onClick={() => setMode('studio')} className={mode === 'studio' ? 'selected' : ''}><Layers3 size={15} /> Studio <span>Tripo API</span></button></div>
      <label className={`upload-card ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}><input type="file" accept="image/jpeg,image/png" onChange={e => pick(e.target.files?.[0])} /><span className="upload-icon"><CloudUpload size={21} /></span><span className="upload-title">{file?.name || 'Drop your photo here'}</span><span className="upload-subtitle">or <b>browse files</b> <span>·</span> JPG or PNG, up to 12 MB</span></label>
      {error && <p className="form-error" role="alert"><TriangleAlert size={14} />{error}</p>}
      <button className="primary-button" disabled={!file || submitting} onClick={() => void startGeneration()}><span>{submitting ? 'Uploading your photo…' : 'Turn a photo into 3D'}</span>{submitting ? <LoaderCircle className="spin" size={18} /> : <ArrowUpRight size={18} />}</button><div className="secure-note"><span className="secure-lock">⌑</span> Your images stay private and secure</div>
    </div><div className="hero-visual"><div className="visual-topline"><span><span className="live-dot" /> LIVE PREVIEW</span><button>Drag to explore <Rotate3D size={14} /></button></div><div className="model-stage"><div className="model-glow"/><ModelViewer/><div className="stage-badge"><span className="stage-badge-icon"><Box size={15} /></span><span><b>Sample object</b><small>Interactive 3D preview</small></span><ChevronDown size={16} /></div><div className="stage-index"><span>01</span><i/> 3D VIEW</div></div><div className="trust-note">✳ <span>Hidden surfaces are AI-inferred</span><span className="trust-sep">·</span><span>Scale not calibrated</span></div></div></section>}

    {screen === 'generate' && <section className="workflow" id="workspace"><button className="back-link" onClick={startOver}><ArrowLeft size={15}/> Start over</button><div className="workflow-heading"><div className="eyebrow"><span className="eyebrow-dot"/> STEP 02 · GENERATE</div><h1>{job?.status === 'FAILED' ? <>We couldn’t finish <span>this model.</span></> : <>Your model is <span>taking shape.</span></>}</h1><p>{job?.status === 'FAILED' ? 'Your photo is still here. Review the issue, then try again.' : 'We’ll keep you updated as the reconstruction moves through each stage.'}</p></div><div className="generate-grid"><div className="progress-card"><div className="card-kicker">GENERATION STATUS <span className={`status-pill ${job?.status === 'FAILED' ? 'failed' : ''}`}><span className="status-pulse"/>{job?.status === 'FAILED' ? 'Needs attention' : 'In progress'}</span></div><div className="stage-list">{stages.map((stage, index) => {
      const current = job?.status === stage.status;
      const done = activeIndex > index || job?.status === 'READY';
      return <div className={`stage-row ${current ? 'current' : ''} ${done ? 'complete' : ''}`} key={stage.status}><span className="stage-marker">{done ? <Check size={13}/> : current ? <LoaderCircle className="spin" size={15}/> : <span/>}</span><span className="stage-copy"><b>{stage.title}</b><small>{stage.description}</small></span>{current && <span className="stage-now">NOW</span>}</div>;
    })}{job?.status === 'READY' && <div className="stage-row complete"><span className="stage-marker"><Check size={13}/></span><span className="stage-copy"><b>Your model is ready</b><small>Opening the interactive inspection workspace…</small></span></div>}{job?.status === 'FAILED' && <div className="failure-message"><TriangleAlert size={16}/><span>{error || 'The reconstruction worker reported a failure.'}</span></div>}</div>{error && job?.status !== 'FAILED' && <p className="form-error" role="status"><TriangleAlert size={14}/>{error}</p>}<div className="job-footnote">Job <code>{jobId.slice(-8)}</code> <span>·</span> Updates every 3 seconds</div></div>
      <div className="cutout-card"><div className="card-kicker">LIVE OBJECT CUTOUT <span className="cutout-live"><span className="live-dot"/> LIVE</span></div><div className="cutout-preview">{job?.assets.cutoutUrl ? <img src={job.assets.cutoutUrl} alt="Background removed object cutout"/> : previewUrl ? <><img className="source-preview" src={previewUrl} alt="Your uploaded object"/><div className="cutout-pending"><LoaderCircle className="spin" size={15}/> Cutout appears here when ready</div></> : <div className="cutout-pending"><LoaderCircle className="spin" size={15}/> Waiting for your cutout…</div>}</div><p className="cutout-caption">{job?.assets.cutoutUrl ? 'Background removed · ready for reconstruction' : 'Removing the background helps the model focus on your object.'}</p></div></div></section>}

    {screen === 'inspect' && <section className="workflow inspect-workspace" id="workspace"><button className="back-link" onClick={startOver}><ArrowLeft size={15}/> New model</button><div className="inspect-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> STEP 03 · INSPECT</div><h1>Your object, <span>in 3D.</span></h1><p>Drag to orbit · Scroll to zoom · Right-click to pan</p></div><div className="ready-pill"><Check size={14}/> MODEL READY</div></div>
      {job?.recognition ? <section className="recognition-card" aria-label="AI object recognition"><div className="recognition-top"><span className="recognition-icon"><Sparkles size={16}/></span><span className="recognition-heading"><b>AI identified your object</b><small>Estimates from visual cues · photo scale is not calibrated</small></span><span className="ai-tag">AI ESTIMATE</span></div><div className="recognition-fields"><label>Object name<input value={recognitionDraft.objectName} onChange={e => setRecognitionDraft(current => ({ ...current, objectName: e.target.value }))} aria-label="Edit recognized object name"/></label><label>Category<input value={recognitionDraft.category} onChange={e => setRecognitionDraft(current => ({ ...current, category: e.target.value }))} aria-label="Edit object category"/></label><fieldset className="dimension-fields"><legend>Estimated dimensions <span>mm</span></legend>{(['length', 'width', 'height'] as const).map(side => <label key={side}>{side}<input type="number" min="0" step="1" value={recognitionDraft[side]} onChange={e => setRecognitionDraft(current => ({ ...current, [side]: e.target.value }))} aria-label={`Edit estimated ${side} in millimeters`}/></label>)}</fieldset></div>{job?.recognition.photoTip && <p className="photo-tip"><span>PHOTO TIP</span>{job.recognition.photoTip}</p>}</section> : <section className="recognition-card recognition-empty"><Sparkles size={16}/><span>Object recognition wasn’t available for this upload. You can still inspect the generated model.</span></section>}
      {job?.meshReport?.aiSummary && <section className="readiness-card"><div><span className="readiness-eyebrow">MESH READINESS</span><p>{job.meshReport.aiSummary}</p></div><div className="mesh-metrics"><span><b>{job.meshReport.triangles?.toLocaleString() ?? '—'}</b> triangles</span><span><b>{job.meshReport.components ?? '—'}</b> parts</span><span className={job.meshReport.isWatertight ? 'metric-good' : 'metric-warn'}><b>{job.meshReport.isWatertight ? 'Closed' : 'Open'}</b> mesh</span></div></section>}
      <div className="inspect-tabs"><button className={mobileInspectTab === 'photo' ? 'active' : ''} onClick={() => setMobileInspectTab('photo')}>Original photo</button><button className={mobileInspectTab === 'model' ? 'active' : ''} onClick={() => setMobileInspectTab('model')}>3D model</button></div><div className="inspect-grid"><article className={`inspect-panel photo-panel ${mobileInspectTab === 'photo' ? 'mobile-active' : ''}`}><div className="panel-heading"><span>01 <i/> ORIGINAL PHOTO</span><small>Source image</small></div><div className="photo-stage">{previewUrl && <img src={previewUrl} alt="Original uploaded photo"/>}</div></article><article className={`inspect-panel model-panel ${mobileInspectTab === 'model' ? 'mobile-active' : ''}`}><div className="panel-heading"><span>02 <i/> 3D MODEL</span><small>Interactive preview</small></div><div className="inspect-model-stage">{job?.assets.glbUrl ? <ModelViewer src={job.assets.glbUrl} showControls engine={job.engine}/> : <div className="asset-pending"><Box size={24}/><span>Model file is not available yet.</span></div>}<div className="model-label"><Box size={14}/> {recognitionDraft.objectName || file?.name || 'Generated object'} <span>·</span> AI-generated</div></div></article></div>
      <section className="export-card"><div className="export-heading"><span><Download size={15}/> EXPORT YOUR MODEL</span><small>Ready for your next step</small></div><div className="export-options"><a className={`export-option primary-export ${job?.assets.glbUrl ? '' : 'disabled'}`} href={job?.assets.glbUrl ? assetDownloadUrl(job.jobId, 'glb') : undefined}><span className="export-icon"><Box size={17}/></span><span><b>Download GLB</b><small>Textured 3D model</small></span><Download size={15}/></a><a className={`export-option ${job?.assets.objZipUrl ? '' : 'disabled'}`} href={job?.assets.objZipUrl ? assetDownloadUrl(job.jobId, 'obj-zip') : undefined}><span className="export-icon"><FileArchive size={17}/></span><span><b>OBJ package</b><small>Mesh, material & texture ZIP</small></span><Download size={15}/></a><div className="export-option stl-export"><span className="export-icon"><Printer size={17}/></span><span className="stl-copy"><b>STL for 3D printing</b><small>Coordinates scaled to millimeters</small><span className="stl-dimensions">{(['length', 'width', 'height'] as const).map(side => <label key={side}><span>{side === 'length' ? 'L' : side === 'width' ? 'W' : 'H'}</span><input aria-label={`STL ${side} in millimeters`} type="number" min="0.1" step="1" value={recognitionDraft[side]} onChange={e => setRecognitionDraft(current => ({ ...current, [side]: e.target.value }))}/></label>)}</span></span><a className={job?.assets.stlUrl ? 'stl-download' : 'stl-download disabled'} href={job?.assets.stlUrl ? stlDownloadUrl(job.jobId, recognitionDraft) : undefined} aria-label="Download scaled STL"><Download size={15}/></a></div></div><p className="stl-note">STL files do not store units. We scale the mesh to these dimensions and treat its coordinates as millimeters.</p></section>
      <div className="trust-note">✳ <span>Hidden surfaces are AI-inferred</span><span className="trust-sep">·</span><span>Scale not calibrated for the 3D preview</span></div>{job?.warnings?.length ? <div className="warning-list">{job.warnings.map((warning, i) => <p key={i}><TriangleAlert size={14}/>{warning}</p>)}</div> : null}</section>}

    {screen === 'upload' && <section className="tips" id="how"><div className="tips-heading"><span className="tips-label">A GOOD PHOTO MAKES</span><b>all the difference</b></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>One object</b><small>Keep it simple</small></span></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>Whole object in frame</b><small>Leave a little breathing room</small></span></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>Soft, even lighting</b><small>Natural light works great</small></span></div></section>}
    <footer className="footer"><span>© 2026 Transform2Shape</span><span>From pixels to possibilities <span className="footer-spark">✳</span></span></footer>
  </main>;
}
