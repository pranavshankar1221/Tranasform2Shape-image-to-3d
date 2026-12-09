import { useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { figmaSvgs } from '../assets/figmaAssets';
import type { JobEngine } from '../lib/api';
import type {
  CameraViewMode,
  DisplayMode,
  MeshTelemetry,
  ViewportEnvironment,
} from '../types/workspace';
import ModelViewer, { type ModelViewerHandle } from './ModelViewer';

type EditorWorkspaceProps = {
  modelName: string;
  projectCode: string;
  statusLabel: string;
  engine?: JobEngine;
  modelSrc?: string;
  presetKind: 'sneaker' | 'chair' | 'fox' | 'mug';
  telemetry: MeshTelemetry;
  onTelemetryUpdate: (telemetry: MeshTelemetry) => void;
  onInspect: () => void;
  onExport: () => void;
};

const DISPLAY_MODES: { id: DisplayMode; label: string; subtitle: string }[] = [
  { id: 'material', label: 'Material', subtitle: 'Material preview' },
  { id: 'solid', label: 'Solid', subtitle: 'Solid shading' },
  { id: 'clay', label: 'Clay', subtitle: 'Clay sculpting' },
  { id: 'wireframe', label: 'Wireframe', subtitle: 'Wireframe topology' },
];

const ENVIRONMENTS: { id: ViewportEnvironment; label: string }[] = [
  { id: 'studio_softbox', label: 'Studio softbox' },
  { id: 'outdoor_hdri', label: 'Outdoor HDRI' },
  { id: 'neutral_studio', label: 'Neutral studio' },
  { id: 'dark_studio', label: 'Dark studio' },
];

const CAMERA_VIEWS: { id: CameraViewMode; label: string; readout: string }[] = [
  { id: 'perspective', label: 'Perspective (Reset)', readout: 'USER PERSPECTIVE' },
  { id: 'front', label: 'Front', readout: 'FRONT ORTHOGRAPHIC' },
  { id: 'side', label: 'Side', readout: 'SIDE VIEW' },
  { id: 'back', label: 'Back', readout: 'BACK VIEW' },
  { id: 'top', label: 'Top', readout: 'TOP VIEW' },
];

export default function EditorWorkspace({
  modelName,
  projectCode,
  statusLabel,
  engine = 'triposr_colab',
  modelSrc,
  presetKind,
  telemetry,
  onTelemetryUpdate,
  onInspect,
  onExport,
}: EditorWorkspaceProps) {
  const viewerRef = useRef<ModelViewerHandle>(null);

  const [displayMode, setDisplayMode] = useState<DisplayMode>('material');
  const [environment, setEnvironment] = useState<ViewportEnvironment>('studio_softbox');
  const [lightingIntensity, setLightingIntensity] = useState<number>(70);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showGizmo, setShowGizmo] = useState<boolean>(true);
  const [showBounds, setShowBounds] = useState<boolean>(false);
  const [cameraView, setCameraView] = useState<CameraViewMode>('perspective');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [tooltipsOpen, setTooltipsOpen] = useState<boolean>(false);

  const exposureEv = ((lightingIntensity - 55) / 50).toFixed(1);
  const exposureLabel = `${Number(exposureEv) >= 0 ? '+' : ''}${exposureEv} EV`;
  const activeModeObj = DISPLAY_MODES.find((m) => m.id === displayMode)!;
  const activeCameraObj = CAMERA_VIEWS.find((c) => c.id === cameraView)!;
  const activeEnvObj = ENVIRONMENTS.find((e) => e.id === environment)!;
  const engineLabel = engine === 'tripo_api_v3' ? 'Tripo v3.5 API' : 'TRELLIS · Kaggle/T4';

  const cycleView = () => {
    const idx = CAMERA_VIEWS.findIndex((c) => c.id === cameraView);
    const next = CAMERA_VIEWS[(idx + 1) % CAMERA_VIEWS.length].id;
    setCameraView(next);
  };

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">03 / MODEL WORKSPACE</span>
          <div className="ws-toolbar-row">
            <h1 className="ws-toolbar-title">{modelName}</h1>
            <span className="t2s-pill-accent">
              <span className="t2s-dot" aria-hidden="true" />
              <span>{statusLabel}</span>
            </span>
            <span
              className="t2s-pill-accent"
              style={{
                background: 'var(--color-raised)',
                border: '1px solid var(--color-line)',
                color: 'var(--color-text)',
              }}
              title="Active 3D reconstruction engine"
            >
              <span>{engineLabel}</span>
            </span>
          </div>
          <p className="ws-toolbar-sub">
            Project {projectCode} &nbsp;·&nbsp; Hidden surfaces are AI-inferred &nbsp;·&nbsp; Scale not calibrated
          </p>
        </div>

        <div className="ws-toolbar-actions">
          <button type="button" className="t2s-btn-raised t2s-btn-sm" onClick={onInspect}>
            Inspect mesh
          </button>
          <button type="button" className="t2s-btn-lime t2s-btn-sm" onClick={onExport}>
            <span aria-hidden="true">↓</span>
            <span>Export</span>
          </button>
        </div>
      </div>

      <div className="editor-workbench">
        {/* Left rail: Viewport properties */}
        <aside className="editor-left-rail" aria-label="Viewport properties">
          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Display mode</h2>
            <div className="editor-mode-grid">
              {DISPLAY_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={`editor-mode-btn ${displayMode === mode.id ? 'is-active' : ''}`}
                  onClick={() => setDisplayMode(mode.id)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </section>

          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Environment</h2>
            <div className="editor-env-list">
              {ENVIRONMENTS.map((env) => {
                const active = environment === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    className={`editor-env-btn ${active ? 'is-active' : ''}`}
                    onClick={() => setEnvironment(env.id)}
                  >
                    {active && <span aria-hidden="true">◉</span>}
                    <span>{env.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Lighting</h2>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Intensity</span>
              <span className="ws-kv-val">{lightingIntensity}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={150}
              step={5}
              value={lightingIntensity}
              onChange={(e) => setLightingIntensity(Number(e.target.value))}
              aria-label="Lighting intensity"
              className="editor-slider"
              style={{
                background: `linear-gradient(to right, var(--color-lime) ${((lightingIntensity - 15) / 135) * 100}%, var(--color-line) ${((lightingIntensity - 15) / 135) * 100}%)`,
              }}
            />
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Exposure</span>
              <span className="ws-kv-val">{exposureLabel}</span>
            </div>
          </section>

          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Overlays</h2>
            <button
              type="button"
              className={`editor-toggle-row ${showGrid ? 'is-on' : ''}`}
              onClick={() => setShowGrid((v) => !v)}
            >
              <span>Ground grid</span>
              <span>{showGrid ? 'On' : 'Off'}</span>
            </button>
            <button
              type="button"
              className={`editor-toggle-row ${showGizmo ? 'is-on' : ''}`}
              onClick={() => setShowGizmo((v) => !v)}
            >
              <span>Axis gizmo</span>
              <span>{showGizmo ? 'On' : 'Off'}</span>
            </button>
            <button
              type="button"
              className={`editor-toggle-row ${showBounds ? 'is-on' : ''}`}
              onClick={() => setShowBounds((v) => !v)}
            >
              <span>Bounds</span>
              <span>{showBounds ? 'On' : 'Off'}</span>
            </button>
          </section>
        </aside>

        {/* Center: Viewport toolbar + 3D canvas + help strip */}
        <div className="editor-center">
          <div className="viewport-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <select
                aria-label="Camera projection or angle"
                className="ws-select"
                style={{ width: 'auto', padding: '7px 10px', fontSize: 12, fontWeight: 600 }}
                value={cameraView}
                onChange={(e) => setCameraView(e.target.value as CameraViewMode)}
              >
                {CAMERA_VIEWS.map((view) => (
                  <option key={view.id} value={view.id}>
                    {view.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`t2s-btn-raised t2s-btn-sm ${showGrid ? '' : ''}`}
                style={
                  showGrid
                    ? { borderColor: 'var(--color-accent)', color: 'var(--color-accent)' }
                    : undefined
                }
                onClick={() => setShowGrid((v) => !v)}
              >
                <span aria-hidden="true">▦</span>
                <span>Grid</span>
              </button>
            </div>

            <button
              type="button"
              className="t2s-btn-raised t2s-btn-sm"
              onClick={() => {
                setCameraView('perspective');
                viewerRef.current?.frameModel();
              }}
            >
              <span aria-hidden="true">⛶</span>
              <span>Reset view</span>
            </button>
          </div>

          <div className="viewport-stage">
            <ModelViewer
              ref={viewerRef}
              src={modelSrc}
              presetKind={presetKind}
              displayMode={displayMode}
              environment={environment}
              lightingIntensity={lightingIntensity}
              showGrid={showGrid}
              showBounds={showBounds}
              cameraView={cameraView}
              autoRotate={autoRotate}
              onTelemetry={onTelemetryUpdate}
            />

            <div className="viewport-readout">
              <b>{activeCameraObj.readout}</b>
              <span>{activeModeObj.subtitle}</span>
            </div>

            <div className="viewport-controls-stack" aria-label="Viewport quick controls">
              <button
                type="button"
                className={`viewport-ctrl-btn ${autoRotate ? 'is-active' : ''}`}
                onClick={() => setAutoRotate((v) => !v)}
                title={autoRotate ? 'Pause auto-orbit' : 'Auto-orbit model'}
                aria-label="Toggle auto-orbit"
              >
                ⟳
              </button>
              <button
                type="button"
                className="viewport-ctrl-btn"
                onClick={cycleView}
                title="Cycle camera angle"
                aria-label="Cycle camera angle"
              >
                ↔
              </button>
              <button
                type="button"
                className="viewport-ctrl-btn"
                onClick={() => viewerRef.current?.zoomIn()}
                title="Zoom in"
                aria-label="Zoom in"
              >
                ＋
              </button>
              <button
                type="button"
                className="viewport-ctrl-btn"
                onClick={() => viewerRef.current?.zoomOut()}
                title="Zoom out"
                aria-label="Zoom out"
              >
                −
              </button>
            </div>

            {showGizmo && (
              <div className="viewport-gizmo-wrap" aria-hidden="true">
                <img
                  src={figmaSvgs.xyzGizmo}
                  alt=""
                  width={68}
                  height={68}
                  style={{ width: 68, height: 68, display: 'block' }}
                />
                <div className="viewport-axis-legend">X &nbsp;/&nbsp; Y &nbsp;/&nbsp; Z</div>
              </div>
            )}
          </div>

          <div className="viewport-help-bar">
            <span>Drag: Orbit &nbsp;·&nbsp; Shift + drag: Pan &nbsp;·&nbsp; Scroll: Zoom</span>
            <button
              type="button"
              onClick={() => setTooltipsOpen((v) => !v)}
              style={{
                background: 'none',
                border: 0,
                padding: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                color: 'var(--color-accent)',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={13} />
              <span>Viewport tooltips</span>
            </button>
          </div>

          {tooltipsOpen && (
            <div className="ws-card ws-card-compact">
              <div className="ws-kv-row">
                <b style={{ fontSize: 13 }}>Viewport tooltips</b>
                <button
                  type="button"
                  className="t2s-btn-raised t2s-btn-sm"
                  onClick={() => setTooltipsOpen(false)}
                >
                  Close
                </button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-muted)', lineHeight: '18px' }}>
                <div>
                  <strong style={{ color: 'var(--color-text)' }}>Orbit</strong> &nbsp;•&nbsp; Drag
                  to rotate the camera around the model
                </div>
                <div>
                  <strong style={{ color: 'var(--color-text)' }}>Frame model</strong> &nbsp;•&nbsp;
                  Fit the selected mesh to the viewport
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right rail: Model properties */}
        <aside className="editor-right-rail" aria-label="Model properties">
          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Scene</h2>
            <span className="t2s-pill-accent" style={{ alignSelf: 'flex-start' }}>
              <span>◇</span>
              <span>{modelName.replace(/\s+model$/i, '')} mesh</span>
            </span>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-muted)' }}>
              ◉ &nbsp;{activeEnvObj.label}
            </div>
            <div style={{ fontSize: 11, color: 'var(--color-muted)' }}>
              Engine: <strong style={{ color: 'var(--color-text)' }}>{engineLabel}</strong>
            </div>
          </section>

          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Model information</h2>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Vertices</span>
              <span className="ws-kv-val">{telemetry.vertices.toLocaleString()}</span>
            </div>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Triangles</span>
              <span className="ws-kv-val">{telemetry.triangles.toLocaleString()}</span>
            </div>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Materials</span>
              <span className="ws-kv-val">{telemetry.materials}</span>
            </div>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Asset size</span>
              <span className="ws-kv-val">{telemetry.assetSizeLabel}</span>
            </div>
          </section>

          <section className="ws-card ws-card-compact">
            <h2 className="ws-card-title-sm">Estimated bounds</h2>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Width (X)</span>
              <span className="ws-kv-val">{telemetry.boundsMm.x} mm</span>
            </div>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Height (Y)</span>
              <span className="ws-kv-val">{telemetry.boundsMm.y} mm</span>
            </div>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Depth (Z)</span>
              <span className="ws-kv-val">{telemetry.boundsMm.z} mm</span>
            </div>
            <button
              type="button"
              className="t2s-btn-raised t2s-btn-sm"
              style={{ alignSelf: 'flex-start', marginTop: 2 }}
              onClick={onInspect}
            >
              View mesh details
            </button>
            <p style={{ margin: '4px 0 0', fontSize: 11, lineHeight: '15px', color: 'var(--color-muted)' }}>
              Scale not calibrated &nbsp;·&nbsp; Hidden surfaces are AI-inferred
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
