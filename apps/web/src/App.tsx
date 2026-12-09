import { useEffect, useState, type FormEvent } from 'react';
import { LoaderCircle, Printer, X } from 'lucide-react';
import { SAMPLE_PROJECTS } from './data/samples';
import {
  createJob,
  createMultiImageJob,
  createTextJob,
  deleteJob,
  getJob,
  listJobs,
  sendToOctoPrint,
  type JobResponse,
  type MultiImageView,
} from './lib/api';
import { useAuth } from './context/AuthContext';
import type {
  GenerationEngineChoice,
  InputMode,
  MeshTelemetry,
  RecognitionDraft,
  ResolvedTheme,
  SampleProject,
  ThemePreference,
  WorkspaceScreen,
} from './types/workspace';
import LandingPage from './components/LandingPage';
import AuthPages from './components/AuthPages';
import WorkspaceShell from './components/WorkspaceShell';
import UploadWorkspace from './components/UploadWorkspace';
import GenerationWorkspace from './components/GenerationWorkspace';
import EditorWorkspace from './components/EditorWorkspace';
import InspectionWorkspace from './components/InspectionWorkspace';
import ExportWorkspace from './components/ExportWorkspace';
import ProjectsWorkspace from './components/ProjectsWorkspace';
import SettingsWorkspace from './components/SettingsWorkspace';

function projectStorageKey(uid?: string): string {
  return uid ? `t2s.projectIds.${uid}` : 't2s.projectIds.anon';
}

function readProjectIds(uid?: string): string[] {
  if (!uid) return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(projectStorageKey(uid)) ?? '[]');
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string').slice(0, 30)
      : [];
  } catch {
    return [];
  }
}

function readThemePreference(): ThemePreference {
  const stored = localStorage.getItem('t2s.themePref');
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  const legacy = localStorage.getItem('t2s.theme');
  if (legacy === 'light' || legacy === 'dark') return legacy;
  return 'dark';
}

const PROTECTED_SCREENS: WorkspaceScreen[] = [
  'projects',
  'upload',
  'generate',
  'editor',
  'inspect',
  'export',
  'settings',
];

export default function App() {
  const {
    user,
    loading: authLoading,
    idleWarningSeconds,
    sessionTimeoutMinutes,
    extendSession,
    signOutUser,
  } = useAuth();

  const [screen, setScreen] = useState<WorkspaceScreen>('landing');
  const [intendedScreen, setIntendedScreen] = useState<WorkspaceScreen>('upload');
  const [themePreference, setThemePreference] = useState<ThemePreference>(readThemePreference);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  const [engine, setEngine] = useState<GenerationEngineChoice>(() =>
    localStorage.getItem('t2s.defaultEngine') === 'studio' ? 'studio' : 'draft'
  );
  const [autoDownload, setAutoDownload] = useState<boolean>(
    () => localStorage.getItem('t2s.autoDownload') !== 'false'
  );

  // Upload & Job state
  const [inputMode, setInputMode] = useState<InputMode>('single');
  const [file, setFile] = useState<File>();
  const [previewUrl, setPreviewUrl] = useState('');
  const [multiSlots, setMultiSlots] = useState<Partial<Record<MultiImageView, File>>>({});
  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState('');
  const [selectedSample, setSelectedSample] = useState<SampleProject>(SAMPLE_PROJECTS[0]);
  const [usingSample, setUsingSample] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(48);
  const [error, setError] = useState('');

  const [jobId, setJobId] = useState('');
  const [job, setJob] = useState<JobResponse>();
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [realProjects, setRealProjects] = useState<JobResponse[]>([]);
  const [dismissedSampleIds, setDismissedSampleIds] = useState<string[]>([]);

  const [recognitionDraft, setRecognitionDraft] = useState<RecognitionDraft>({
    objectName: SAMPLE_PROJECTS[0].name,
    category: SAMPLE_PROJECTS[0].category,
    length: String(SAMPLE_PROJECTS[0].dimensions.length),
    width: String(SAMPLE_PROJECTS[0].dimensions.width),
    height: String(SAMPLE_PROJECTS[0].dimensions.height),
  });

  const [telemetry, setTelemetry] = useState<MeshTelemetry>({
    vertices: SAMPLE_PROJECTS[0].vertices,
    triangles: SAMPLE_PROJECTS[0].triangles,
    materials: SAMPLE_PROJECTS[0].materials,
    assetSizeLabel: SAMPLE_PROJECTS[0].sizeLabel,
    boundsMm: {
      x: SAMPLE_PROJECTS[0].dimensions.length,
      y: SAMPLE_PROJECTS[0].dimensions.width,
      z: SAMPLE_PROJECTS[0].dimensions.height,
    },
  });

  // Modals
  const [helpOpen, setHelpOpen] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [printerUrl, setPrinterUrl] = useState('');
  const [printerKey, setPrinterKey] = useState('');
  const [printerStartNow, setPrinterStartNow] = useState(false);
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printerMessage, setPrinterMessage] = useState('');

  const resolvedTheme: ResolvedTheme =
    themePreference === 'system' ? (systemDark ? 'dark' : 'light') : themePreference;

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    localStorage.setItem('t2s.themePref', themePreference);
    localStorage.setItem('t2s.theme', resolvedTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#111314' : '#f7f7fa');
    }
  }, [themePreference, resolvedTheme]);

  // Sync per-user project IDs when Firebase user changes
  useEffect(() => {
    if (user?.uid) {
      setProjectIds(readProjectIds(user.uid));
    } else {
      setProjectIds([]);
      setRealProjects([]);
      setJobId('');
      setJob(undefined);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    localStorage.setItem(projectStorageKey(user.uid), JSON.stringify(projectIds));
  }, [projectIds, user?.uid]);

  // Enforce protected workspace routes
  useEffect(() => {
    if (authLoading) return;
    if (!user && PROTECTED_SCREENS.includes(screen)) {
      setIntendedScreen(screen);
      setScreen('signin');
    } else if (user && (screen === 'signin' || screen === 'signup')) {
      setScreen(PROTECTED_SCREENS.includes(intendedScreen) ? intendedScreen : 'upload');
    }
  }, [authLoading, user, screen, intendedScreen]);

  useEffect(() => {
    localStorage.setItem('t2s.defaultEngine', engine);
  }, [engine]);

  useEffect(() => {
    localStorage.setItem('t2s.autoDownload', String(autoDownload));
  }, [autoDownload]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [screen]);

  // Load real projects from authenticated MongoDB backend when opening My Projects
  useEffect(() => {
    if (!user || screen !== 'projects') return;
    let cancelled = false;
    void (async () => {
      try {
        const backendJobs = await listJobs();
        if (cancelled) return;
        setRealProjects(backendJobs);
        setProjectIds((curr) => {
          const merged = [...new Set([...backendJobs.map((j) => j.jobId), ...curr])].slice(0, 50);
          return merged;
        });
      } catch {
        if (projectIds.length === 0) return;
        const results = await Promise.all(projectIds.map((id) => getJob(id).catch(() => undefined)));
        if (!cancelled) {
          setRealProjects(
            results
              .filter((item): item is JobResponse => Boolean(item))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, screen]);

  // Poll active backend job
  useEffect(() => {
    if (!jobId || !user) return;
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let terminal = false;
      try {
        const fresh = await getJob(jobId);
        if (cancelled) return;
        setJob(fresh);
        setError('');
        if (fresh.status === 'READY') {
          terminal = true;
          if (fresh.recognition) {
            setRecognitionDraft({
              objectName: fresh.recognition.objectName ?? 'Generated model',
              category: fresh.recognition.category ?? 'Object',
              length: fresh.recognition.estimatedDimensionsMm?.length?.toString() ?? '200',
              width: fresh.recognition.estimatedDimensionsMm?.width?.toString() ?? '120',
              height: fresh.recognition.estimatedDimensionsMm?.height?.toString() ?? '100',
            });
          }
          setScreen((curr) => (curr === 'generate' ? 'editor' : curr));
        } else if (fresh.status === 'FAILED') {
          setError(fresh.error || 'Generation could not be completed.');
          terminal = true;
        }
      } catch {
        if (!cancelled) setError('Could not refresh job status. Retrying shortly…');
      }
      if (!cancelled && !terminal) {
        timeout = setTimeout(poll, 3000);
      }
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [jobId, user]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const toggleTheme = () => {
    setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const navigateTo = (target: WorkspaceScreen) => {
    if (PROTECTED_SCREENS.includes(target) && !user) {
      setIntendedScreen(target);
      setScreen('signin');
      return;
    }
    setScreen(target);
  };

  const pickSingle = (candidate?: File) => {
    if (!candidate) return;
    if (!['image/jpeg', 'image/png'].includes(candidate.type)) {
      setError('Choose a JPG or PNG image up to 12 MB and try again.');
      return;
    }
    if (candidate.size > 12 * 1024 * 1024) {
      setError('That image exceeds 12 MB. Choose a smaller JPG or PNG file.');
      return;
    }
    setError('');
    setFile(candidate);
    setUsingSample(false);
    setJob(undefined);
    setJobId('');
  };

  const pickMultiSlot = (view: MultiImageView, candidate?: File) => {
    if (!candidate) return;
    if (!['image/jpeg', 'image/png'].includes(candidate.type)) {
      setError('Choose a JPG or PNG image for each angle slot.');
      return;
    }
    if (candidate.size > 12 * 1024 * 1024) {
      setError('Each angle image must be 12 MB or smaller.');
      return;
    }
    setError('');
    setMultiSlots((curr) => ({ ...curr, [view]: candidate }));
    setUsingSample(false);
    setJob(undefined);
    setJobId('');
  };

  const clearMultiSlot = (view: MultiImageView) => {
    setError('');
    setMultiSlots((curr) => {
      const next = { ...curr };
      delete next[view];
      return next;
    });
  };

  const selectSample = (sample: SampleProject) => {
    setSelectedSample(sample);
    setUsingSample(true);
    setFile(undefined);
    setJob(undefined);
    setJobId('');
    setError('');
    setInputMode('single');
    setRecognitionDraft({
      objectName: sample.name,
      category: sample.category,
      length: String(sample.dimensions.length),
      width: String(sample.dimensions.width),
      height: String(sample.dimensions.height),
    });
    setTelemetry({
      vertices: sample.vertices,
      triangles: sample.triangles,
      materials: sample.materials,
      assetSizeLabel: sample.sizeLabel,
      boundsMm: {
        x: sample.dimensions.length,
        y: sample.dimensions.width,
        z: sample.dimensions.height,
      },
    });
  };

  const startGeneration = async () => {
    if (submitting) return;
    if (!user) {
      setIntendedScreen('upload');
      setScreen('signin');
      return;
    }

    if (usingSample && inputMode === 'single' && !file) {
      setScreen('generate');
      return;
    }

    if (inputMode === 'text' && prompt.trim().length < 4) {
      setError('Add a description of at least 4 characters.');
      return;
    }
    const orderedMultiViews: MultiImageView[] = ['front', 'left', 'right', 'back'];
    const multiPayload = orderedMultiViews
      .filter((view): view is MultiImageView => Boolean(multiSlots[view]))
      .map((view) => ({ file: multiSlots[view]!, view }));

    if (inputMode === 'multi' && (!multiSlots.front || multiPayload.length < 2)) {
      setError('Add a Front image plus at least 1 additional angle (Left, Right, or Back).');
      return;
    }
    if (inputMode === 'single' && !file) {
      setError('Select an image file or choose a sample first.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(48);
    setError('');

    try {
      const requestedEngine = engine === 'studio' ? 'tripo_api_v3' : 'triposr_colab';
      const created =
        inputMode === 'text'
          ? await createTextJob(prompt.trim(), stylePreset || undefined, requestedEngine)
          : inputMode === 'multi'
            ? await createMultiImageJob(multiPayload, requestedEngine)
            : await createJob(file!, requestedEngine);

      setUploadProgress(100);
      if (inputMode === 'multi') setFile(multiSlots.front ?? multiPayload[0]?.file);
      else if (inputMode === 'text') setFile(undefined);

      setUsingSample(false);
      setJobId(created.jobId);
      setProjectIds((curr) => [created.jobId, ...curr.filter((id) => id !== created.jobId)].slice(0, 30));
      setJob(undefined);
      setScreen('generate');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start generation. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const openRealProject = (selected: JobResponse) => {
    setUsingSample(false);
    setFile(undefined);
    setJobId(selected.jobId);
    setJob(selected);
    setError(selected.status === 'FAILED' ? selected.error ?? 'Generation failed.' : '');
    if (selected.recognition) {
      setRecognitionDraft({
        objectName: selected.recognition.objectName ?? `Model ${selected.jobId.slice(-6)}`,
        category: selected.recognition.category ?? 'Object',
        length: selected.recognition.estimatedDimensionsMm?.length?.toString() ?? '200',
        width: selected.recognition.estimatedDimensionsMm?.width?.toString() ?? '120',
        height: selected.recognition.estimatedDimensionsMm?.height?.toString() ?? '100',
      });
    }
    navigateTo(selected.status === 'READY' ? 'editor' : 'generate');
  };

  const openSampleInScreen = (sample: SampleProject, target: WorkspaceScreen) => {
    selectSample(sample);
    navigateTo(target);
  };

  const uploadToPrinter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!job || printerBusy) return;
    const dimensions = [recognitionDraft.length, recognitionDraft.width, recognitionDraft.height];
    if (dimensions.some((v) => !Number.isFinite(Number(v)) || Number(v) <= 0)) {
      setPrinterMessage('Enter positive X, Y, and Z values before uploading.');
      return;
    }
    setPrinterBusy(true);
    setPrinterMessage('');
    try {
      const result = await sendToOctoPrint(
        job.jobId,
        printerUrl.trim(),
        printerKey.trim(),
        recognitionDraft,
        printerStartNow
      );
      setPrinterMessage(result.message);
      setPrinterKey('');
    } catch (cause) {
      setPrinterMessage(
        cause instanceof Error
          ? cause.message
          : 'OctoPrint upload failed. Check the URL, API key, and server logs.'
      );
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setScreen('landing');
  };

  const activeModelName = job?.recognition?.objectName
    ? job.recognition.objectName
    : usingSample
      ? selectedSample.name
      : file?.name
        ? file.name.replace(/\.[^.]+$/, '')
        : 'Sneaker model';

  const activeBreadcrumb =
    screen === 'projects' || screen === 'settings'
      ? 'Personal workspace'
      : `Projects  /  ${activeModelName}`;

  const activeThumbnail =
    job?.assets.sourceUrl || previewUrl || selectedSample.image;

  const activeModelSrc = job?.assets.glbUrl || (usingSample ? selectedSample.modelSrc : undefined);
  const activeProjectCode = jobId ? jobId.slice(-6).toUpperCase() : selectedSample.id;

  const userDisplayName = user?.displayName || user?.email?.split('@')[0] || '';
  const userEmail = user?.email || '';

  return (
    <div className={`t2s-root theme-${resolvedTheme}`}>
      {authLoading && PROTECTED_SCREENS.includes(screen) ? (
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            gap: 12,
            color: 'var(--color-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <LoaderCircle size={18} className="t2s-spin" />
            <span>Verifying your session…</span>
          </div>
        </div>
      ) : screen === 'landing' ? (
        <LandingPage
          theme={resolvedTheme}
          isAuthenticated={Boolean(user)}
          userLabel={userDisplayName}
          onToggleTheme={toggleTheme}
          onStartUpload={() => navigateTo('upload')}
          onOpenProjects={() => navigateTo('projects')}
          onOpenSneakerEditor={() => openSampleInScreen(SAMPLE_PROJECTS[0], 'editor')}
          onOpenSignIn={() => {
            setIntendedScreen('upload');
            setScreen('signin');
          }}
          onOpenSignUp={() => {
            setIntendedScreen('upload');
            setScreen('signup');
          }}
        />
      ) : screen === 'signin' || screen === 'signup' ? (
        <AuthPages
          mode={screen}
          theme={resolvedTheme}
          onToggleTheme={toggleTheme}
          onSwitchMode={(nextMode) => setScreen(nextMode)}
          onBackHome={() => setScreen('landing')}
          onAuthSuccess={() =>
            setScreen(PROTECTED_SCREENS.includes(intendedScreen) ? intendedScreen : 'upload')
          }
        />
      ) : (
        <WorkspaceShell
          activeScreen={screen}
          breadcrumb={activeBreadcrumb}
          theme={resolvedTheme}
          onToggleTheme={toggleTheme}
          onNavigate={navigateTo}
          projectCount={projectIds.length + SAMPLE_PROJECTS.length - dismissedSampleIds.length}
          userDisplayName={userDisplayName}
          userEmail={userEmail}
          userPhotoUrl={user?.photoURL}
          onSignOut={() => void handleSignOut()}
          onOpenHelp={() => setHelpOpen(true)}
        >
          {screen === 'projects' && (
            <ProjectsWorkspace
              realProjects={realProjects}
              dismissedSampleIds={dismissedSampleIds}
              onOpenRealProject={openRealProject}
              onOpenSampleProject={(sample) => openSampleInScreen(sample, 'editor')}
              onDeleteRealProject={(id) => {
                setProjectIds((curr) => curr.filter((x) => x !== id));
                setRealProjects((curr) => curr.filter((x) => x.jobId !== id));
                void deleteJob(id).catch(() => undefined);
              }}
              onDeleteSampleProject={(id) =>
                setDismissedSampleIds((curr) => (curr.includes(id) ? curr : [...curr, id]))
              }
              onCreateNew={() => navigateTo('upload')}
            />
          )}

          {screen === 'upload' && (
            <UploadWorkspace
              inputMode={inputMode}
              onInputModeChange={(m) => {
                setInputMode(m);
                setError('');
              }}
              engine={engine}
              onEngineChange={setEngine}
              file={file}
              previewUrl={previewUrl}
              multiSlots={multiSlots}
              prompt={prompt}
              onPromptChange={setPrompt}
              stylePreset={stylePreset}
              onStylePresetChange={setStylePreset}
              onPickSingle={pickSingle}
              onPickMultiSlot={pickMultiSlot}
              onClearMultiSlot={clearMultiSlot}
              selectedSample={selectedSample}
              onSelectSample={selectSample}
              usingSample={usingSample}
              submitting={submitting}
              uploadProgress={uploadProgress}
              error={error}
              onClearError={() => setError('')}
              onContinue={() => void startGeneration()}
              onCancelUpload={() => setSubmitting(false)}
            />
          )}

          {screen === 'generate' && (
            <GenerationWorkspace
              job={job}
              jobId={jobId}
              previewUrl={previewUrl}
              selectedSample={selectedSample}
              usingSample={usingSample}
              engine={engine}
              onEngineChange={setEngine}
              error={error}
              onCancelJob={() => {
                setJobId('');
                setJob(undefined);
                navigateTo('upload');
              }}
              onOpenEditor={() => navigateTo('editor')}
            />
          )}

          {screen === 'editor' && (
            <EditorWorkspace
              modelName={activeModelName}
              projectCode={activeProjectCode}
              statusLabel={job?.status === 'FAILED' ? 'Failed' : 'Ready'}
              engine={job?.engine ?? (engine === 'studio' ? 'tripo_api_v3' : 'triposr_colab')}
              modelSrc={activeModelSrc}
              presetKind={selectedSample.presetKind}
              telemetry={telemetry}
              onTelemetryUpdate={setTelemetry}
              onInspect={() => navigateTo('inspect')}
              onExport={() => navigateTo('export')}
            />
          )}

          {screen === 'inspect' && (
            <InspectionWorkspace
              modelName={activeModelName}
              job={job}
              modelSrc={activeModelSrc}
              presetKind={selectedSample.presetKind}
              telemetry={telemetry}
              recognitionDraft={recognitionDraft}
              onRecognitionChange={setRecognitionDraft}
              onTelemetryUpdate={setTelemetry}
              onBackToEditor={() => navigateTo('editor')}
              onContinueToExport={() => navigateTo('export')}
            />
          )}

          {screen === 'export' && (
            <ExportWorkspace
              modelName={activeModelName}
              thumbnailUrl={activeThumbnail}
              job={job}
              telemetry={telemetry}
              recognitionDraft={recognitionDraft}
              onRecognitionChange={setRecognitionDraft}
              onBackToInspection={() => navigateTo('inspect')}
              onOpenOctoPrint={() => {
                setPrinterMessage('');
                setPrinterKey('');
                setPrinterOpen(true);
              }}
            />
          )}

          {screen === 'settings' && (
            <SettingsWorkspace
              engine={engine}
              onEngineChange={setEngine}
              themePreference={themePreference}
              onThemePreferenceChange={setThemePreference}
              autoDownload={autoDownload}
              onAutoDownloadChange={setAutoDownload}
              userDisplayName={userDisplayName}
              userEmail={userEmail}
              emailVerified={Boolean(user?.emailVerified)}
              sessionTimeoutMinutes={sessionTimeoutMinutes}
              onSignOut={() => void handleSignOut()}
              projectCount={projectIds.length}
              onClearHistory={() => {
                setProjectIds([]);
                setRealProjects([]);
              }}
              onOpenHelp={() => setHelpOpen(true)}
            />
          )}
        </WorkspaceShell>
      )}

      {/* Inactivity Session Timeout Warning Modal */}
      {user && idleWarningSeconds !== null && (
        <div className="ws-modal-backdrop" role="presentation">
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="timeout-modal-title">
            <h3 id="timeout-modal-title">Session timing out soon</h3>
            <p>
              You have been inactive. For security, your workspace session will automatically sign
              out in <strong>{idleWarningSeconds}s</strong>.
            </p>
            <div className="ws-modal-actions">
              <button
                type="button"
                className="t2s-btn-raised"
                onClick={() => void handleSignOut()}
              >
                Sign out now
              </button>
              <button
                type="button"
                className="t2s-btn-lime"
                onClick={() => void extendSession()}
              >
                Stay signed in
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Help & Support Modal */}
      {helpOpen && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setHelpOpen(false);
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="help-modal-title">
            <div className="ws-kv-row">
              <h3 id="help-modal-title">Help &amp; documentation</h3>
              <button
                type="button"
                className="t2s-btn-raised t2s-btn-sm"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help dialog"
              >
                <X size={14} />
              </button>
            </div>
            <p>
              <strong>1. Choosing an input:</strong> Upload a single well-lit JPG/PNG, enter a
              descriptive text prompt, or upload 2–4 labeled angles.
            </p>
            <p>
              <strong>2. 3D Editor &amp; Inspection:</strong> Switch between Material, Solid, Clay,
              and Wireframe shading, inspect watertightness, and verify millimeter dimensions.
            </p>
            <p>
              <strong>3. Exporting:</strong> Download GLB for web, OBJ ZIP for editing, or
              dimension-scaled STL (including repaired manifold meshes) for 3D printing and OctoPrint.
            </p>
            <div className="ws-modal-actions">
              <button type="button" className="t2s-btn-lime" onClick={() => setHelpOpen(false)}>
                Got it
              </button>
            </div>
          </section>
        </div>
      )}

      {/* OctoPrint Upload Modal */}
      {printerOpen && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setPrinterOpen(false);
              setPrinterKey('');
            }
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="printer-modal-title">
            <div className="ws-kv-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="t2s-pill-accent">
                  <Printer size={14} />
                </span>
                <h3 id="printer-modal-title">Send STL to OctoPrint</h3>
              </div>
              <button
                type="button"
                className="t2s-btn-raised t2s-btn-sm"
                onClick={() => {
                  setPrinterOpen(false);
                  setPrinterKey('');
                }}
                aria-label="Close dialog"
              >
                <X size={14} />
              </button>
            </div>
            <p>Upload a dimension-scaled, repaired STL directly to your printer library.</p>
            <form onSubmit={(e) => void uploadToPrinter(e)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>
                OctoPrint base URL
                <input
                  type="url"
                  required
                  className="ws-input"
                  value={printerUrl}
                  onChange={(e) => setPrinterUrl(e.target.value)}
                  placeholder="http://octopi.local"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>
                API key
                <input
                  type="password"
                  required
                  className="ws-input"
                  value={printerKey}
                  onChange={(e) => setPrinterKey(e.target.value)}
                  placeholder="Enter your OctoPrint API key"
                  autoComplete="off"
                />
              </label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'var(--color-raised)',
                  border: '1px solid var(--color-line)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>Start print immediately after upload</span>
                <input
                  type="checkbox"
                  checked={printerStartNow}
                  onChange={(e) => setPrinterStartNow(e.target.checked)}
                />
              </label>
              <p style={{ fontSize: 11, color: 'var(--color-warn)' }}>
                {printerStartNow
                  ? 'Sent through your API server · Key is not saved · Print starts immediately'
                  : 'Sent through your API server · Key is not saved · Printing will not start'}
              </p>
              {printerMessage && (
                <p style={{ fontSize: 12, color: 'var(--color-accent)' }} role="status">
                  {printerMessage}
                </p>
              )}
              <div className="ws-modal-actions">
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => {
                    setPrinterOpen(false);
                    setPrinterKey('');
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="t2s-btn-lime" disabled={printerBusy || !job}>
                  {printerBusy ? (
                    <>
                      <LoaderCircle size={14} className="t2s-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <span>Upload STL ↗</span>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
