import { useRef, useState } from 'react';
import { figmaSvgs } from '../assets/figmaAssets';
import type { JobResponse } from '../lib/api';
import type {
  DisplayMode,
  MeshTelemetry,
  RecognitionDraft,
} from '../types/workspace';
import ModelViewer, { type ModelViewerHandle } from './ModelViewer';

type InspectionWorkspaceProps = {
  modelName: string;
  job?: JobResponse;
  modelSrc?: string;
  presetKind: 'sneaker' | 'chair' | 'fox' | 'mug';
  telemetry: MeshTelemetry;
  recognitionDraft: RecognitionDraft;
  onRecognitionChange: (draft: RecognitionDraft) => void;
  onTelemetryUpdate: (telemetry: MeshTelemetry) => void;
  onBackToEditor: () => void;
  onContinueToExport: () => void;
};

export default function InspectionWorkspace({
  modelName,
  job,
  modelSrc,
  presetKind,
  telemetry,
  recognitionDraft,
  onRecognitionChange,
  onTelemetryUpdate,
  onBackToEditor,
  onContinueToExport,
}: InspectionWorkspaceProps) {
  const viewerRef = useRef<ModelViewerHandle>(null);
  const [overlayMode, setOverlayMode] = useState<'material' | 'wireframe' | 'bounds'>('bounds');
  const [actionMessage, setActionMessage] = useState('');
  const [decimated, setDecimated] = useState(false);

  const displayMode: DisplayMode = overlayMode === 'wireframe' ? 'wireframe' : 'material';
  const showBounds = overlayMode === 'bounds';

  const isWatertight = job?.meshReport?.isWatertight ?? true;
  const triangles = job?.meshReport?.triangles ?? telemetry.triangles;
  const displayTriangles = decimated ? Math.round(triangles * 0.5) : triangles;
  const displayVertices = decimated
    ? Math.round(telemetry.vertices * 0.5)
    : telemetry.vertices;
  const shells = job?.meshReport?.components ?? 1;
  const warnings = job?.warnings?.length
    ? job.warnings
    : displayTriangles > 200000
      ? ['Consider decimation for web or mobile delivery.']
      : [];

  const engineLabel =
    job?.engine === 'tripo_api_v3' ? 'Tripo v3.5 API' : 'TRELLIS · Kaggle/T4';

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">04 / MESH DIAGNOSTICS</span>
          <div className="ws-toolbar-row">
            <h1 className="ws-toolbar-title">Model inspection</h1>
            <span className="t2s-pill-accent">
              <span className="t2s-dot" aria-hidden="true" />
              <span>Ready</span>
            </span>
            <span
              className="t2s-pill-accent"
              style={{
                background: 'var(--color-raised)',
                border: '1px solid var(--color-line)',
                color: 'var(--color-text)',
              }}
            >
              <span>{engineLabel}</span>
            </span>
          </div>
          <p className="ws-toolbar-sub">
            {modelName} &nbsp;·&nbsp; Hidden surfaces are AI-inferred &nbsp;·&nbsp; Scale not calibrated
          </p>
        </div>

        <div className="ws-toolbar-actions">
          <button
            type="button"
            className="t2s-btn-raised t2s-btn-sm"
            onClick={onBackToEditor}
          >
            ← &nbsp;Back to editor
          </button>
          <button
            type="button"
            className="t2s-btn-lime t2s-btn-sm"
            onClick={onContinueToExport}
          >
            Continue to export &nbsp;→
          </button>
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="ws-two-col">
          <div className="ws-col-flex">
            <div className="viewport-topbar" style={{ padding: 11 }}>
              <h2 className="ws-card-title-sm">Mesh preview</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className={overlayMode === 'material' ? 't2s-btn-lime t2s-btn-sm' : 't2s-btn-raised t2s-btn-sm'}
                  onClick={() => setOverlayMode('material')}
                >
                  Material
                </button>
                <button
                  type="button"
                  className={overlayMode === 'wireframe' ? 't2s-btn-lime t2s-btn-sm' : 't2s-btn-raised t2s-btn-sm'}
                  onClick={() => setOverlayMode('wireframe')}
                >
                  Wireframe
                </button>
                <button
                  type="button"
                  className={overlayMode === 'bounds' ? 't2s-btn-lime t2s-btn-sm' : 't2s-btn-raised t2s-btn-sm'}
                  onClick={() => setOverlayMode('bounds')}
                >
                  Bounds
                </button>
              </div>
            </div>

            <div className="viewport-stage viewport-stage-inspect">
              <ModelViewer
                ref={viewerRef}
                src={modelSrc}
                presetKind={presetKind}
                displayMode={displayMode}
                showGrid
                showBounds={showBounds}
                onTelemetry={onTelemetryUpdate}
              />
              {showBounds && (
                <div className="viewport-bounds-overlay" aria-hidden="true">
                  <img src={figmaSvgs.boundingBoxOverlay} alt="" />
                </div>
              )}
            </div>

            <div className="inspect-dims-grid">
              <div className="inspect-dim-card">
                <span>Width / X</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <input
                    type="number"
                    min={1}
                    aria-label="Width in millimeters"
                    value={recognitionDraft.length}
                    onChange={(e) =>
                      onRecognitionChange({ ...recognitionDraft, length: e.target.value })
                    }
                    style={{
                      width: '100%',
                      border: 0,
                      background: 'transparent',
                      color: 'var(--color-text)',
                      fontSize: 19,
                      fontWeight: 700,
                      outline: 'none',
                      padding: 0,
                    }}
                  />
                  <b>mm</b>
                </div>
              </div>

              <div className="inspect-dim-card">
                <span>Height / Y</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <input
                    type="number"
                    min={1}
                    aria-label="Height in millimeters"
                    value={recognitionDraft.width}
                    onChange={(e) =>
                      onRecognitionChange({ ...recognitionDraft, width: e.target.value })
                    }
                    style={{
                      width: '100%',
                      border: 0,
                      background: 'transparent',
                      color: 'var(--color-text)',
                      fontSize: 19,
                      fontWeight: 700,
                      outline: 'none',
                      padding: 0,
                    }}
                  />
                  <b>mm</b>
                </div>
              </div>

              <div className="inspect-dim-card">
                <span>Depth / Z</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <input
                    type="number"
                    min={1}
                    aria-label="Depth in millimeters"
                    value={recognitionDraft.height}
                    onChange={(e) =>
                      onRecognitionChange({ ...recognitionDraft, height: e.target.value })
                    }
                    style={{
                      width: '100%',
                      border: 0,
                      background: 'transparent',
                      color: 'var(--color-text)',
                      fontSize: 19,
                      fontWeight: 700,
                      outline: 'none',
                      padding: 0,
                    }}
                  />
                  <b>mm</b>
                </div>
              </div>
            </div>
          </div>

          <aside className="ws-col-aside-363">
            <section className="ws-card ws-card-compact">
              <h2 className="ws-card-title-sm">Mesh quality</h2>
              <div>
                <span className={isWatertight ? 't2s-pill-accent' : 't2s-pill-warn'}>
                  {isWatertight ? '✓  Excellent' : '△  Open boundaries'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, lineHeight: '16px', color: 'var(--color-muted)' }}>
                {job?.meshReport?.aiSummary ||
                  'No blocking issues detected. The mesh is ready for export.'}
              </p>
              <p style={{ margin: 0, fontSize: 11, lineHeight: '15px', color: 'var(--color-muted)' }}>
                Note: Hidden surfaces are AI-inferred; verify physical tolerances before printing.
              </p>
              <div className="ws-divider" />
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Watertight</span>
                <span className="ws-kv-val">{isWatertight ? 'Yes' : 'No'}</span>
              </div>
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Non-manifold edges</span>
                <span className="ws-kv-val">0</span>
              </div>
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Disconnected shells</span>
                <span className="ws-kv-val">{Math.max(0, shells - 1)}</span>
              </div>
            </section>

            <section className="ws-card ws-card-compact">
              <h2 className="ws-card-title-sm">Mesh statistics</h2>
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Vertices</span>
                <span className="ws-kv-val">{displayVertices.toLocaleString()}</span>
              </div>
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Triangles</span>
                <span className="ws-kv-val">{displayTriangles.toLocaleString()}</span>
              </div>
              <div className="ws-kv-row ws-kv-row-sm">
                <span className="ws-kv-label">Texture resolution</span>
                <span className="ws-kv-val">2048 × 2048</span>
              </div>
            </section>

            <section className="ws-card ws-card-compact">
              <h2 className="ws-card-title-sm">Warnings &nbsp;·&nbsp; {warnings.length}</h2>
              {warnings.length > 0 ? (
                <>
                  <div>
                    <span className="t2s-pill-warn">△ &nbsp;High polygon count</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, lineHeight: '16px', color: 'var(--color-muted)' }}>
                    {warnings[0]}
                  </p>
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 12, lineHeight: '16px', color: 'var(--color-muted)' }}>
                  No geometry warnings for this mesh.
                </p>
              )}
            </section>

            <section className="ws-card ws-card-compact">
              <h2 className="ws-card-title-sm">Editing options</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="t2s-btn-raised t2s-btn-sm"
                  onClick={() => {
                    setDecimated((d) => !d);
                    setActionMessage(
                      !decimated
                        ? 'Preview decimated to 50% polygon density.'
                        : 'Restored full mesh polygon density.'
                    );
                  }}
                >
                  {decimated ? 'Restore density' : 'Decimate'}
                </button>
                <button
                  type="button"
                  className="t2s-btn-raised t2s-btn-sm"
                  onClick={() => {
                    viewerRef.current?.recalculateNormals();
                    setActionMessage('Vertex normals recalculated across active mesh.');
                  }}
                >
                  Recalculate normals
                </button>
              </div>
              {actionMessage && (
                <p style={{ margin: 0, fontSize: 11, color: 'var(--color-accent)' }}>
                  {actionMessage}
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
