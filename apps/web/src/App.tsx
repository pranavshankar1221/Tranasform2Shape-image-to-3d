import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Box, Check, ChevronDown, CircleHelp, CloudUpload, Download, FileArchive, FolderOpen, Gauge, Layers3, LoaderCircle, Menu, Moon, Printer, Rotate3D, Settings2, Sparkles, Sun, TriangleAlert, Type, Images, X } from 'lucide-react';
import ModelViewer from './components/ModelViewer';
import LandingPage, { AxisGizmo } from './components/LandingPage';
import { assetDownloadUrl, createJob, createMultiImageJob, createTextJob, getJob, repairedStlDownloadUrl, sendToOctoPrint, stlDownloadUrl, type JobResponse, type JobStatus, type MultiImageView } from './lib/api';
import './workflow.css';
import './product.css';

type Mode = 'draft' | 'studio';
type Screen = 'upload' | 'generate' | 'inspect';
type RecognitionDraft = { objectName: string; category: string; length: string; width: string; height: string };
type InputMode = 'single' | 'text' | 'multi';
type Page = 'home' | 'workspace' | 'projects' | 'settings';

function readProjectIds(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('t2s.projectIds') ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 30) : [];
  } catch { return []; }
}

const stages: { status: JobStatus; title: string; description: string }[] = [
  { status: 'QUEUED', title: 'In the queue', description: 'Your photo is safely uploaded and waiting for a worker.' },
  { status: 'PREPROCESSING', title: 'Preparing your photo', description: 'Isolating the object and checking image quality.' },
  { status: 'RECONSTRUCTING', title: 'Building your 3D shape', description: 'The worker is reconstructing your object from the photo.' },
  { status: 'EXPORTING', title: 'Finishing your model', description: 'Packaging the model and inspection files.' },
];
const statusOrder: JobStatus[] = ['QUEUED', 'PREPROCESSING', 'RECONSTRUCTING', 'EXPORTING', 'READY'];

export default function App() {
  const [mode, setMode] = useState<Mode>(() => localStorage.getItem('t2s.defaultEngine') === 'studio' ? 'studio' : 'draft');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => localStorage.getItem('t2s.theme') === 'light' ? 'light' : 'dark');
  const [page, setPage] = useState<Page>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('single');
  const [screen, setScreen] = useState<Screen>('upload');
  const [file, setFile] = useState<File>();
  const [multiFiles, setMultiFiles] = useState<File[]>([]);
  const [multiViews, setMultiViews] = useState<MultiImageView[]>([]);
  const [prompt, setPrompt] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [job, setJob] = useState<JobResponse>();
  const [projectIds, setProjectIds] = useState<string[]>(readProjectIds);
  const [projects, setProjects] = useState<JobResponse[]>([]);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [printerUrl, setPrinterUrl] = useState('');
  const [printerKey, setPrinterKey] = useState('');
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printerMessage, setPrinterMessage] = useState('');
  const [jobId, setJobId] = useState('');
  const [error, setError] = useState('');
  const [mobileInspectTab, setMobileInspectTab] = useState<'photo' | 'model'>('model');
  const [recognitionDraft, setRecognitionDraft] = useState<RecognitionDraft>({ objectName: '', category: '', length: '', width: '', height: '' });

  useEffect(() => { localStorage.setItem('t2s.projectIds', JSON.stringify(projectIds)); }, [projectIds]);
  useEffect(() => { localStorage.setItem('t2s.defaultEngine', mode); }, [mode]);
  useEffect(() => { localStorage.setItem('t2s.theme', theme); }, [theme]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [page]);

  useEffect(() => {
    if (page !== 'projects') return;
    let cancelled = false;
    void Promise.all(projectIds.map(id => getJob(id).catch(() => undefined))).then(results => {
      if (!cancelled) setProjects(results.filter((item): item is JobResponse => Boolean(item)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    });
    return () => { cancelled = true; };
  }, [page, projectIds]);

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

  const pickMulti = (candidates: FileList | null) => {
    if (!candidates) return;
    const added = Array.from(candidates);
    if (added.some(candidate => !['image/jpeg', 'image/png'].includes(candidate.type))) { setError('Choose JPG or PNG images for every angle.'); return; }
    if (added.some(candidate => candidate.size > 12 * 1024 * 1024)) { setError('Each image must be 12 MB or smaller.'); return; }
    if (added.length < 2 || added.length > 4) { setError('Choose between 2 and 4 angle images.'); return; }
    setError('');
    setMultiFiles(added);
    setMultiViews(added.map((_, index) => (['front', 'left', 'back', 'right'] as MultiImageView[])[index]));
  };

  const startGeneration = async () => {
    if (submitting) return;
    if (inputMode === 'single' && !file) return;
    if (inputMode === 'text' && prompt.trim().length < 4) { setError('Add a description of at least 4 characters.'); return; }
    if (inputMode === 'multi' && (multiFiles.length < 2 || multiFiles.length > 4 || !multiViews.includes('front') || new Set(multiViews).size !== multiViews.length)) { setError('Choose 2 to 4 views, including a front view.'); return; }
    setSubmitting(true);
    setError('');
    try {
      const created = inputMode === 'text'
        ? await createTextJob(prompt.trim())
        : inputMode === 'multi'
          ? await createMultiImageJob(multiFiles.map((image, index) => ({ file: image, view: multiViews[index] })))
          : await createJob(file!, mode === 'studio' ? 'tripo_api_v3' : 'triposr_colab');
      if (inputMode === 'multi') setFile(multiFiles[0]);
      else if (inputMode === 'text') setFile(undefined);
      setJobId(created.jobId);
      setProjectIds(current => [created.jobId, ...current.filter(id => id !== created.jobId)].slice(0, 30));
      setJob(undefined);
      setScreen('generate');
      setPage('workspace');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start generation. Please try again.');
    } finally { setSubmitting(false); }
  };

  const startOver = () => {
    setJobId('');
    setJob(undefined);
    setError('');
    setScreen('upload');
    setPage('workspace');
  };

  const openProject = (selected: JobResponse) => {
    setJobId(selected.jobId);
    setJob(selected);
    setError(selected.status === 'FAILED' ? selected.error ?? 'Generation failed.' : '');
    setScreen(selected.status === 'READY' ? 'inspect' : 'generate');
    setFile(undefined);
    setPage('workspace');
  };

  const uploadToPrinter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!job || printerBusy) return;
    const dimensions = [recognitionDraft.length, recognitionDraft.width, recognitionDraft.height];
    if (dimensions.some(value => !Number.isFinite(Number(value)) || Number(value) <= 0)) {
      setPrinterMessage('Enter positive L, W, and H values in the STL dimensions before uploading.');
      return;
    }
    setPrinterBusy(true);
    setPrinterMessage('');
    try {
      const result = await sendToOctoPrint(job.jobId, printerUrl.trim(), printerKey.trim(), recognitionDraft);
      setPrinterMessage(result.message);
      setPrinterKey('');
    } catch (cause) {
      setPrinterMessage(cause instanceof Error ? cause.message : 'OctoPrint upload failed. Check the URL, API key, and server logs.');
    } finally { setPrinterBusy(false); }
  };

  const activeIndex = job ? statusOrder.indexOf(job.status) : 0;

  return <main className={`app-shell ${theme}-theme`}>
    <header className="topbar"><a className="brand" href="#home" onClick={event => { event.preventDefault(); setPage("home"); setMobileNavOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><img className="brand-logo" src="/transform2shape-logo.svg" alt="" /><span className="brand-wordmark">Transform<span>2</span>Shape</span></a><nav className={`top-nav ${mobileNavOpen ? 'mobile-open' : ''}`} aria-label="Primary navigation">{page === 'home' ? <><button className="nav-active" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</button><button onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>Features</button><button onClick={() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' })}>About</button><button onClick={() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })}>FAQ</button></> : <><button onClick={() => { setPage('home'); setMobileNavOpen(false); }}>Home</button><button className={page === "workspace" ? "nav-active" : ""} onClick={() => { setPage("workspace"); setScreen("upload"); setMobileNavOpen(false); }}>Workspace</button><button className={page === "projects" ? "nav-active" : ""} onClick={() => { setPage("projects"); setMobileNavOpen(false); }}>My Projects <span className="nav-count">{projectIds.length}</span></button><button className={page === "settings" ? "nav-active" : ""} onClick={() => { setPage("settings"); setMobileNavOpen(false); }}>Settings</button></>}</nav><div className="top-actions"><button className="theme-toggle" type="button" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} onClick={() => setTheme(value => value === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}</button>{page === 'home' && <button className="top-cta" onClick={() => { setPage('workspace'); setScreen('upload'); }}>Get Started <ArrowRight size={14}/></button>}<button className="help-button" aria-label="Help"><CircleHelp size={18} /></button><button className="avatar" aria-label="Account">A</button><button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(value => !value)}>{mobileNavOpen ? <X size={20}/> : <Menu size={20}/>}</button></div></header>

    {page === 'home' && <LandingPage onCreate={() => { setPage('workspace'); setScreen('upload'); }} onProjects={() => setPage('projects')} />}

    {page === 'projects' && <section className="app-page projects-page"><div className="page-heading"><div><span className="landing-kicker"><i/> YOUR WORKSPACE</span><h1>My projects</h1><p>Pick up a model where you left off.</p></div><button className="primary-button compact-button" onClick={() => { setPage('workspace'); setScreen('upload'); }}><ArrowUpRight size={16}/> New project</button></div>{projects.length ? <div className="project-grid">{projects.map(project => <article className="project-card" key={project.jobId} role="button" tabIndex={0} onClick={() => openProject(project)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openProject(project); } }}> <span className={`project-status ${project.status.toLowerCase()}`}>{project.status === 'READY' ? 'Ready' : project.status === 'FAILED' ? 'Failed' : 'Processing'}</span><div className="project-preview">{project.assets.sourceUrl ? <img src={project.assets.sourceUrl} alt="Project source"/> : <span className="project-placeholder"><Box size={32}/></span>}<span className="project-preview-mark"><Rotate3D size={14}/></span></div><span className="project-copy"><b>{project.recognition?.objectName || project.prompt?.slice(0, 38) || `Model ${project.jobId.slice(-6)}`}</b><small>{project.mode === 'text_to_3d' ? 'Text generation' : project.mode === 'multi_image' ? 'Multi-image' : 'Image generation'} · {new Date(project.createdAt).toLocaleDateString()}</small></span></article>)}</div> : <div className="empty-projects"><span><FolderOpen size={26}/></span><h2>No projects yet</h2><p>Your generated models will appear here on this device.</p><button className="secondary-button" onClick={() => { setPage('workspace'); setScreen('upload'); }}>Create your first model <ArrowRight size={15}/></button></div>}</section>}

    {page === 'settings' && <section className="app-page settings-page"><div className="page-heading"><div><span className="landing-kicker"><i/> PREFERENCES</span><h1>Settings</h1><p>Choose defaults for future generations and manage your local workspace.</p></div></div><div className="settings-layout"><nav className="settings-nav"><span className="settings-nav-active"><Settings2 size={15}/> General</span><span><Gauge size={15}/> Model preferences</span><span><FolderOpen size={15}/> Storage</span><span><CircleHelp size={15}/> About</span></nav><div className="settings-content"><section className="settings-card"><div className="settings-card-heading"><span className="settings-icon"><Layers3 size={16}/></span><div><b>Model preferences</b><small>Choose the engine used for new single-image projects.</small></div></div><label className="settings-field">Default generation engine<select value={mode} onChange={event => setMode(event.target.value as Mode)}><option value="draft">Local TripoSR T4 · Draft</option><option value="studio">Tripo v3.5 · Studio</option></select></label><div className="settings-note"><Sparkles size={14}/> Text and multi-image modes use Tripo Studio automatically.</div></section><section className="settings-card"><div className="settings-card-heading"><span className="settings-icon"><FolderOpen size={16}/></span><div><b>Storage and privacy</b><small>Uploads are stored in a private Supabase bucket.</small></div><span className="connected-pill"><i/> Private</span></div><div className="settings-value-row"><span>Project history</span><b>This browser · {projectIds.length} saved IDs</b></div><div className="settings-value-row"><span>Asset links</span><b>Signed and temporary</b></div><button className="text-button" onClick={() => { setProjectIds([]); setProjects([]); }}>Clear project history from this device</button></section><section className="settings-card"><div className="settings-card-heading"><span className="settings-icon"><Printer size={16}/></span><div><b>OctoPrint</b><small>Connect when you send a scaled STL from Inspect.</small></div></div><p className="settings-description">Your API key is sent only for the upload request and is not saved. The printer must be reachable by the API server on your private network.</p></section><section className="settings-card about-card"><b>Transform2Shape</b><span>From pixels to possibilities.</span><small>Image · inspect · export</small></section></div></div></section>}

    {page === 'workspace' && screen === 'upload' && <section className="hero" id="workspace"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> YOUR IDEA, IN 3D</div><h1>Make it real.<br /><span>{inputMode === 'single' ? 'From one photo.' : inputMode === 'text' ? 'From your words.' : 'From every angle.'}</span></h1><p className="hero-desc">Turn an idea or product photo into an editable 3D asset.<br className="desktop-break" /> Inspect it from every angle before you export.</p>
      <div className="input-mode-tabs" role="tablist" aria-label="Choose a model input"><button role="tab" aria-selected={inputMode === 'single'} className={inputMode === 'single' ? 'active' : ''} onClick={() => { setInputMode('single'); setError(''); }}><CloudUpload size={14}/> Single image</button><button role="tab" aria-selected={inputMode === 'text'} className={inputMode === 'text' ? 'active' : ''} onClick={() => { setInputMode('text'); setError(''); }}><Type size={14}/> Text to 3D</button><button role="tab" aria-selected={inputMode === 'multi'} className={inputMode === 'multi' ? 'active' : ''} onClick={() => { setInputMode('multi'); setError(''); }}><Images size={14}/> Multi-image</button></div>
      {inputMode === 'single' && <><div className="mode-switch" aria-label="Choose generation mode"><button onClick={() => setMode('draft')} className={mode === 'draft' ? 'selected' : ''}><Sparkles size={15} /> Draft <span>Local T4</span></button><button onClick={() => setMode('studio')} className={mode === 'studio' ? 'selected' : ''}><Layers3 size={15} /> Studio <span>Tripo API</span></button></div><label className={`upload-card ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}><input type="file" accept="image/jpeg,image/png" onChange={e => pick(e.target.files?.[0])} /><span className="upload-icon"><CloudUpload size={21} /></span><span className="upload-title">{file?.name || 'Drop your photo here'}</span><span className="upload-subtitle">or <b>browse files</b> <span>·</span> JPG or PNG, up to 12 MB</span></label></>}
      {inputMode === 'text' && <label className="prompt-field">Describe your 3D model<textarea maxLength={1000} rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="A small ceramic desk lamp with a rounded base and warm linen shade…"/><span>{prompt.length}/1000 · Be specific about shape, material, and details</span></label>}
      {inputMode === 'multi' && <div className="multi-upload"><label className="upload-card"><input type="file" accept="image/jpeg,image/png" multiple onChange={e => pickMulti(e.target.files)}/><span className="upload-icon"><Images size={21}/></span><span className="upload-title">{multiFiles.length ? `${multiFiles.length} angle images selected` : 'Add 2–4 photos of one object'}</span><span className="upload-subtitle">JPG or PNG · up to 12 MB each · include the front view</span></label>{multiFiles.length > 0 && <div className="multi-file-list">{multiFiles.map((image, index) => <label className="multi-file-row" key={`${image.name}-${index}`}><span>{image.name}</span><select aria-label={`Angle for ${image.name}`} value={multiViews[index]} onChange={e => setMultiViews(current => current.map((view, viewIndex) => viewIndex === index ? e.target.value as MultiImageView : view))}><option value="front">Front</option><option value="left">Left</option><option value="back">Back</option><option value="right">Right</option></select></label>)}<small>Use a different angle for every photo. Front view is required.</small></div>}</div>}
      {error && <p className="form-error" role="alert"><TriangleAlert size={14} />{error}</p>}
      <button className="primary-button" disabled={submitting || (inputMode === 'single' && !file) || (inputMode === 'text' && prompt.trim().length < 4) || (inputMode === 'multi' && multiFiles.length < 2)} onClick={() => void startGeneration()}><span>{submitting ? 'Starting generation…' : inputMode === 'text' ? 'Create from text' : inputMode === 'multi' ? 'Create from multiple angles' : 'Turn a photo into 3D'}</span>{submitting ? <LoaderCircle className="spin" size={18} /> : <ArrowUpRight size={18} />}</button><div className="secure-note"><span className="secure-lock">⌑</span> Your images stay private and secure</div>
    </div><div className="hero-visual"><div className="visual-topline"><span><span className="live-dot" /> LIVE PREVIEW</span><button>Drag to explore <Rotate3D size={14} /></button></div><div className="model-stage"><div className="model-glow"/><ModelViewer/><div className="stage-badge"><span className="stage-badge-icon"><Box size={15} /></span><span><b>Sample object</b><small>Interactive 3D preview</small></span><ChevronDown size={16} /></div><div className="stage-index"><span>01</span><i/> 3D VIEW</div></div><div className="trust-note">✳ <span>Hidden surfaces are AI-inferred</span><span className="trust-sep">·</span><span>Scale not calibrated</span></div></div></section>}

    {page === 'workspace' && screen === 'generate' && <section className="workflow" id="workspace"><button className="back-link" onClick={startOver}><ArrowLeft size={15}/> Start over</button><div className="workflow-heading"><div className="eyebrow"><span className="eyebrow-dot"/> STEP 02 · GENERATE</div><h1>{job?.status === 'FAILED' ? <>We couldn’t finish <span>this model.</span></> : <>Your model is <span>taking shape.</span></>}</h1><p>{job?.status === 'FAILED' ? 'Your photo is still here. Review the issue, then try again.' : 'We’ll keep you updated as the reconstruction moves through each stage.'}</p></div><div className="generate-grid"><div className="progress-card"><div className="card-kicker">GENERATION STATUS <span className={`status-pill ${job?.status === 'FAILED' ? 'failed' : ''}`}><span className="status-pulse"/>{job?.status === 'FAILED' ? 'Needs attention' : 'In progress'}</span></div><div className="stage-list">{stages.map((stage, index) => {
      const current = job?.status === stage.status;
      const done = activeIndex > index || job?.status === 'READY';
      return <div className={`stage-row ${current ? 'current' : ''} ${done ? 'complete' : ''}`} key={stage.status}><span className="stage-marker">{done ? <Check size={13}/> : current ? <LoaderCircle className="spin" size={15}/> : <span/>}</span><span className="stage-copy"><b>{stage.title}</b><small>{stage.description}</small></span>{current && <span className="stage-now">NOW</span>}</div>;
    })}{job?.status === 'READY' && <div className="stage-row complete"><span className="stage-marker"><Check size={13}/></span><span className="stage-copy"><b>Your model is ready</b><small>Opening the interactive inspection workspace…</small></span></div>}{job?.status === 'FAILED' && <div className="failure-message"><TriangleAlert size={16}/><span>{error || 'The reconstruction worker reported a failure.'}</span></div>}</div>{error && job?.status !== 'FAILED' && <p className="form-error" role="status"><TriangleAlert size={14}/>{error}</p>}<div className="job-footnote">Job <code>{jobId.slice(-8)}</code> <span>·</span> Updates every 3 seconds</div></div>
      {job?.mode === "text_to_3d" ? <div className="cutout-card"><div className="card-kicker">TEXT PROMPT</div><div className="cutout-preview"><div className="generation-input-summary">{job.prompt || prompt}</div></div><p className="cutout-caption">Tripo is building a model from your description.</p></div> : job?.mode === "multi_image" ? <div className="cutout-card"><div className="card-kicker">ANGLE INPUTS</div><div className="cutout-preview"><div className="generation-input-summary"><b>{job.multiImageViews?.length ?? multiFiles.length} angle photos</b><span>{(job.multiImageViews ?? multiViews).map(view => view.toUpperCase()).join(" / ")}</span></div></div><p className="cutout-caption">Tripo uses the labeled views to build a model with more complete geometry.</p></div> : <div className="cutout-card"><div className="card-kicker">LIVE OBJECT CUTOUT <span className="cutout-live"><span className="live-dot"/> LIVE</span></div><div className="cutout-preview">{job?.assets.cutoutUrl ? <img src={job.assets.cutoutUrl} alt="Background removed object cutout"/> : previewUrl ? <><img className="source-preview" src={previewUrl} alt="Your uploaded object"/><div className="cutout-pending"><LoaderCircle className="spin" size={15}/> Cutout appears here when ready</div></> : <div className="cutout-pending"><LoaderCircle className="spin" size={15}/> Waiting for your cutout…</div>}</div><p className="cutout-caption">{job?.assets.cutoutUrl ? 'Background removed · ready for reconstruction' : 'Removing the background helps the model focus on your object.'}</p></div>}</div></section>}

    {page === 'workspace' && screen === 'inspect' && <section className="workflow inspect-workspace" id="workspace"><button className="back-link" onClick={startOver}><ArrowLeft size={15}/> New model</button><div className="inspect-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> STEP 03 · INSPECT</div><h1>Your object, <span>in 3D.</span></h1><p>Drag to orbit · Scroll to zoom · Right-click to pan</p></div><div className="ready-pill"><Check size={14}/> MODEL READY</div></div>
      {job?.recognition ? <section className="recognition-card" aria-label="AI object recognition"><div className="recognition-top"><span className="recognition-icon"><Sparkles size={16}/></span><span className="recognition-heading"><b>AI identified your object</b><small>Estimates from visual cues · photo scale is not calibrated</small></span><span className="ai-tag">AI ESTIMATE</span></div><div className="recognition-fields"><label>Object name<input value={recognitionDraft.objectName} onChange={e => setRecognitionDraft(current => ({ ...current, objectName: e.target.value }))} aria-label="Edit recognized object name"/></label><label>Category<input value={recognitionDraft.category} onChange={e => setRecognitionDraft(current => ({ ...current, category: e.target.value }))} aria-label="Edit object category"/></label><fieldset className="dimension-fields"><legend>Estimated dimensions <span>mm</span></legend>{(['length', 'width', 'height'] as const).map(side => <label key={side}>{side}<input type="number" min="0" step="1" value={recognitionDraft[side]} onChange={e => setRecognitionDraft(current => ({ ...current, [side]: e.target.value }))} aria-label={`Edit estimated ${side} in millimeters`}/></label>)}</fieldset></div>{job?.recognition.photoTip && <p className="photo-tip"><span>PHOTO TIP</span>{job.recognition.photoTip}</p>}</section> : <section className="recognition-card recognition-empty"><Sparkles size={16}/><span>Object recognition wasn’t available for this upload. You can still inspect the generated model.</span></section>}
      {job?.meshReport?.aiSummary && <section className="readiness-card"><div><span className="readiness-eyebrow">MESH READINESS</span><p>{job.meshReport.aiSummary}</p></div><div className="mesh-metrics"><span><b>{job.meshReport.triangles?.toLocaleString() ?? '—'}</b> triangles</span><span><b>{job.meshReport.components ?? '—'}</b> parts</span><span className={job.meshReport.isWatertight ? 'metric-good' : 'metric-warn'}><b>{job.meshReport.isWatertight ? 'Closed' : 'Open'}</b> mesh</span></div></section>}
      <div className="inspect-tabs"><button className={mobileInspectTab === 'photo' ? 'active' : ''} onClick={() => setMobileInspectTab('photo')}>Original photo</button><button className={mobileInspectTab === 'model' ? 'active' : ''} onClick={() => setMobileInspectTab('model')}>3D model</button></div><div className="inspect-grid"><article className={`inspect-panel photo-panel ${mobileInspectTab === 'photo' ? 'mobile-active' : ''}`}><div className="panel-heading"><span>01 <i/> ORIGINAL PHOTO</span><small>Source image</small></div><div className="photo-stage">{previewUrl ? <img src={previewUrl} alt="Original uploaded photo"/> : job?.assets.sourceUrl ? <img src={job.assets.sourceUrl} alt="Saved source image"/> : job?.prompt ? <div className="generation-input-summary">{job.prompt}</div> : multiFiles.length ? <div className="generation-input-summary">{multiFiles.length} labeled angle photos</div> : null}</div></article><article className={`inspect-panel model-panel ${mobileInspectTab === 'model' ? 'mobile-active' : ''}`}><div className="panel-heading"><span>02 <i/> 3D MODEL</span><small>Interactive preview</small></div><div className="inspect-model-stage">{job?.assets.glbUrl ? <ModelViewer src={job.assets.glbUrl} showControls engine={job.engine}/> : <div className="asset-pending"><Box size={24}/><span>Model file is not available yet.</span></div>}<AxisGizmo/><div className="model-label"><Box size={14}/> {recognitionDraft.objectName || file?.name || 'Generated object'} <span>·</span> AI-generated</div></div></article></div>
      <section className="export-card"><div className="export-heading"><span><Download size={15}/> EXPORT YOUR MODEL</span><small>Ready for your next step</small></div><div className="export-options"><a className={`export-option primary-export ${job?.assets.glbUrl ? '' : 'disabled'}`} href={job?.assets.glbUrl ? assetDownloadUrl(job.jobId, 'glb') : undefined}><span className="export-icon"><Box size={17}/></span><span><b>Download GLB</b><small>Textured 3D model</small></span><Download size={15}/></a><a className={`export-option ${job?.assets.objZipUrl ? '' : 'disabled'}`} href={job?.assets.objZipUrl ? assetDownloadUrl(job.jobId, 'obj-zip') : undefined}><span className="export-icon"><FileArchive size={17}/></span><span><b>OBJ package</b><small>Mesh, material & texture ZIP</small></span><Download size={15}/></a><div className="export-option stl-export"><span className="export-icon"><Printer size={17}/></span><span className="stl-copy"><b>STL for 3D printing</b><small>Coordinates scaled to millimeters</small><span className="stl-dimensions">{(['length', 'width', 'height'] as const).map(side => <label key={side}><span>{side === 'length' ? 'L' : side === 'width' ? 'W' : 'H'}</span><input aria-label={`STL ${side} in millimeters`} type="number" min="0.1" step="1" value={recognitionDraft[side]} onChange={e => setRecognitionDraft(current => ({ ...current, [side]: e.target.value }))}/></label>)}</span></span><a className={job?.assets.stlUrl ? 'stl-download' : 'stl-download disabled'} href={job?.assets.stlUrl ? stlDownloadUrl(job.jobId, recognitionDraft) : undefined} aria-label="Download scaled STL"><Download size={15}/></a></div><a className={`export-option repair-export ${job?.assets.repairedStlUrl ? '' : 'disabled'}`} href={job?.assets.repairedStlUrl ? repairedStlDownloadUrl(job.jobId, recognitionDraft) : undefined}><span className="export-icon"><Printer size={17}/></span><span><b>Repair mesh for printing</b><small>Hole-filled, largest part retained</small></span><Download size={15}/></a><button type="button" className={`export-option printer-option ${job?.assets.stlUrl ? "" : "disabled"}`} disabled={!job?.assets.stlUrl} onClick={() => { setPrinterMessage(""); setPrinterKey(""); setPrinterOpen(true); }}><span className="export-icon"><Printer size={17}/></span><span><b>Send to OctoPrint</b><small>Upload STL to local files</small></span><ArrowUpRight size={15}/></button></div><p className="stl-note">STL files do not store units. We scale the mesh to these dimensions and treat its coordinates as millimeters.</p></section>
      <div className="trust-note">✳ <span>Hidden surfaces are AI-inferred</span><span className="trust-sep">·</span><span>Scale not calibrated for the 3D preview</span></div>{job?.warnings?.length ? <div className="warning-list">{job.warnings.map((warning, i) => <p key={i}><TriangleAlert size={14}/>{warning}</p>)}</div> : null}</section>}

    {page === 'workspace' && screen === 'upload' && <section className="tips" id="how"><div className="tips-heading"><span className="tips-label">A GOOD PHOTO MAKES</span><b>all the difference</b></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>One object</b><small>Keep it simple</small></span></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>Whole object in frame</b><small>Leave a little breathing room</small></span></div><div className="tip-item"><span className="tip-check"><Check size={13}/></span><span><b>Soft, even lighting</b><small>Natural light works great</small></span></div></section>}
    {printerOpen && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) { setPrinterOpen(false); setPrinterKey(""); } }}><section className="printer-modal" role="dialog" aria-modal="true" aria-labelledby="printer-title"><div className="modal-heading"><span className="settings-icon"><Printer size={17}/></span><div><h2 id="printer-title">Send STL to OctoPrint</h2><p>Upload a dimension-scaled, repaired STL to your printer library.</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => { setPrinterOpen(false); setPrinterKey(""); }}><X size={17}/></button></div><form onSubmit={event => void uploadToPrinter(event)}><label className="settings-field">OctoPrint base URL<input type="url" required value={printerUrl} onChange={event => setPrinterUrl(event.target.value)} placeholder="http://octopi.local" autoComplete="url"/></label><label className="settings-field">API key<input type="password" required value={printerKey} onChange={event => setPrinterKey(event.target.value)} placeholder="Enter your OctoPrint API key" autoComplete="off"/></label><div className="printer-note"><i/> Sent through your API server · Key is not saved · Printing will not start</div>{printerMessage && <p className={`printer-feedback ${printerBusy ? "pending" : ""}`} role="status">{printerMessage}</p>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => { setPrinterOpen(false); setPrinterKey(""); }}>Cancel</button><button className="primary-button" type="submit" disabled={printerBusy}>{printerBusy ? <><LoaderCircle className="spin" size={15}/> Sending…</> : <>Upload STL <ArrowUpRight size={15}/></>}</button></div></form></section></div>}    <footer className="footer"><a className="footer-brand" href="#home" onClick={event => { event.preventDefault(); setPage('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><img src="/transform2shape-logo.svg" alt=""/><span className="brand-wordmark">Transform<span>2</span>Shape</span></a><span>© 2026 Transform2Shape</span><span>From pixels to possibilities <span className="footer-spark">✳</span></span></footer>
  </main>;
}
