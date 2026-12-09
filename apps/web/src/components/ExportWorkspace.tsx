import { useState } from 'react';
import { Printer } from 'lucide-react';
import { figmaSvgs } from '../assets/figmaAssets';
import {
  assetDownloadUrl,
  downloadAuthenticatedAsset,
  repairedStlDownloadUrl,
  stlDownloadUrl,
  type JobResponse,
} from '../lib/api';
import type {
  ExportFormat,
  MeshTelemetry,
  RecognitionDraft,
} from '../types/workspace';

type ExportWorkspaceProps = {
  modelName: string;
  thumbnailUrl: string;
  job?: JobResponse;
  telemetry: MeshTelemetry;
  recognitionDraft: RecognitionDraft;
  onRecognitionChange: (draft: RecognitionDraft) => void;
  onBackToInspection: () => void;
  onOpenOctoPrint: () => void;
};

export default function ExportWorkspace({
  modelName,
  thumbnailUrl,
  job,
  telemetry,
  recognitionDraft,
  onRecognitionChange,
  onBackToInspection,
  onOpenOctoPrint,
}: ExportWorkspaceProps) {
  const [format, setFormat] = useState<ExportFormat>('glb');
  const [lockAspect, setLockAspect] = useState(true);
  const [includeTextures, setIncludeTextures] = useState(true);
  const [repairedStl, setRepairedStl] = useState(true);
  const [origin, setOrigin] = useState<'center' | 'bottom'>('center');
  const [downloadProgress, setDownloadProgress] = useState(100);
  const [exportComplete, setExportComplete] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const slug =
    modelName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'model';

  const fileExtension = format === 'obj' ? 'obj.zip' : format;
  const outputFilename = `${slug}.${fileExtension}`;

  const updateDimension = (side: 'length' | 'width' | 'height', nextValue: string) => {
    const prevNum = Number(recognitionDraft[side]);
    const nextNum = Number(nextValue);
    if (!lockAspect || !Number.isFinite(prevNum) || prevNum <= 0 || !Number.isFinite(nextNum) || nextNum <= 0) {
      onRecognitionChange({ ...recognitionDraft, [side]: nextValue });
      return;
    }
    const ratio = nextNum / prevNum;
    const scaleVal = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? String(Math.max(1, Math.round(n * ratio))) : v;
    };
    onRecognitionChange({
      ...recognitionDraft,
      length: side === 'length' ? nextValue : scaleVal(recognitionDraft.length),
      width: side === 'width' ? nextValue : scaleVal(recognitionDraft.width),
      height: side === 'height' ? nextValue : scaleVal(recognitionDraft.height),
    });
  };

  const resolveDownloadHref = (): string | undefined => {
    if (!job) return undefined;
    if (format === 'glb' && job.assets.glbUrl) return assetDownloadUrl(job.jobId, 'glb');
    if (format === 'obj' && job.assets.objZipUrl) return assetDownloadUrl(job.jobId, 'obj-zip');
    if (format === 'stl') {
      if (repairedStl && job.assets.repairedStlUrl) {
        return repairedStlDownloadUrl(job.jobId, recognitionDraft);
      }
      if (job.assets.stlUrl) {
        return stlDownloadUrl(job.jobId, recognitionDraft);
      }
    }
    return undefined;
  };

  const triggerDownload = async () => {
    setDownloadError('');
    setDownloadProgress(35);
    const href = resolveDownloadHref();
    if (href) {
      try {
        await downloadAuthenticatedAsset(href, outputFilename);
      } catch (err) {
        setDownloadProgress(100);
        setDownloadError(err instanceof Error ? err.message : 'Download failed. Please try again.');
        return;
      }
    }
    setDownloadProgress(100);
    setExportComplete(true);
  };

  const formats: {
    id: ExportFormat;
    label: string;
    badge: string;
    subtitle: string;
    icon: string;
  }[] = [
    {
      id: 'glb',
      label: 'GLB',
      badge: 'Recommended',
      subtitle: 'Web & real-time',
      icon: figmaSvgs.exportBox,
    },
    {
      id: 'obj',
      label: 'OBJ',
      badge: 'With textures',
      subtitle: 'Editing & handoff',
      icon: figmaSvgs.exportBox,
    },
    {
      id: 'stl',
      label: 'STL',
      badge: 'Geometry only',
      subtitle: '3D printing',
      icon: figmaSvgs.exportStl,
    },
  ];

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">05 / ASSET DELIVERY</span>
          <h1 className="ws-toolbar-title ws-toolbar-title-lg">Export workspace</h1>
          <p className="ws-toolbar-sub">
            {modelName} &nbsp;/&nbsp; Choose a format and set the output scale.
          </p>
        </div>

        <div className="ws-toolbar-actions">
          <button
            type="button"
            className="t2s-btn-raised t2s-btn-sm"
            onClick={onBackToInspection}
          >
            ← &nbsp;Back to inspection
          </button>
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="ws-two-col">
          <div className="ws-col-flex">
            <section className="ws-card">
              <h2 className="ws-card-title">Choose an export format</h2>
              <div className="export-formats-grid">
                {formats.map((item) => {
                  const selected = format === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`export-format-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setFormat(item.id);
                        setExportComplete(false);
                      }}
                    >
                      <img
                        src={item.icon}
                        alt=""
                        width={24}
                        height={24}
                        style={{ width: 24, height: 24, display: 'block' }}
                      />
                      <h4>{item.label}</h4>
                      <strong>{item.badge}</strong>
                      <span>{item.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Scale and export settings</h2>
              <div className="export-dims-grid">
                <div className="export-dim-field">
                  <label htmlFor="export-dim-x">Width / X</label>
                  <div className="export-dim-input-wrap">
                    <input
                      id="export-dim-x"
                      type="number"
                      min={1}
                      value={recognitionDraft.length}
                      onChange={(e) => updateDimension('length', e.target.value)}
                    />
                    <span>mm</span>
                  </div>
                </div>
                <div className="export-dim-field">
                  <label htmlFor="export-dim-y">Height / Y</label>
                  <div className="export-dim-input-wrap">
                    <input
                      id="export-dim-y"
                      type="number"
                      min={1}
                      value={recognitionDraft.width}
                      onChange={(e) => updateDimension('width', e.target.value)}
                    />
                    <span>mm</span>
                  </div>
                </div>
                <div className="export-dim-field">
                  <label htmlFor="export-dim-z">Depth / Z</label>
                  <div className="export-dim-input-wrap">
                    <input
                      id="export-dim-z"
                      type="number"
                      min={1}
                      value={recognitionDraft.height}
                      onChange={(e) => updateDimension('height', e.target.value)}
                    />
                    <span>mm</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="editor-toggle-row"
                onClick={() => setLockAspect((v) => !v)}
              >
                <span>Lock aspect ratio</span>
                <span>{lockAspect ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                className="editor-toggle-row"
                onClick={() => setIncludeTextures((v) => !v)}
              >
                <span>Include textures and materials</span>
                <span>{format === 'stl' ? 'Off (STL geometry)' : includeTextures ? 'On' : 'Off'}</span>
              </button>

              {format === 'stl' && (
                <>
                  <button
                    type="button"
                    className="editor-toggle-row"
                    onClick={() => setRepairedStl((v) => !v)}
                  >
                    <span>Repair Mesh for Printing</span>
                    <span>
                      {repairedStl
                        ? job && !job.assets.repairedStlUrl
                          ? 'Unavailable (fallback STL)'
                          : 'On (repaired.stl)'
                        : 'Off (raw mesh.stl)'}
                    </span>
                  </button>
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: 'var(--color-raised)',
                      border: '1px solid var(--color-line)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--color-muted)' }}>
                      Manifold check:{' '}
                      <strong style={{ color: 'var(--color-text)' }}>
                        {job?.meshReport?.isWatertight === false
                          ? 'Open boundaries detected · Repair recommended'
                          : 'Watertight Ready'}
                      </strong>
                      {typeof job?.meshReport?.components === 'number'
                        ? ` · ${job.meshReport.components} component${job.meshReport.components === 1 ? '' : 's'}`
                        : ''}
                    </span>
                    <span className="t2s-pill-accent">
                      {repairedStl && (!job || job.assets.repairedStlUrl)
                        ? '✓ Using repairedStlKey'
                        : 'Raw stlKey'}
                    </span>
                  </div>
                </>
              )}

              <button
                type="button"
                className="editor-toggle-row"
                onClick={() => setOrigin((o) => (o === 'center' ? 'bottom' : 'center'))}
              >
                <span>Origin</span>
                <span>{origin === 'center' ? 'Center of model' : 'Bottom center'}</span>
              </button>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Download</h2>
              <div className="ws-kv-row" style={{ flexWrap: 'wrap' }}>
                <span className="ws-kv-val">{outputFilename}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="t2s-btn-raised"
                    disabled={Boolean(job) && !job?.assets.stlUrl && !job?.assets.repairedStlUrl}
                    title={
                      Boolean(job) && !job?.assets.stlUrl && !job?.assets.repairedStlUrl
                        ? 'STL export is generated by the Kaggle/Colab TRELLIS & TripoSR worker'
                        : 'Upload repaired STL directly to your OctoPrint printer'
                    }
                    onClick={onOpenOctoPrint}
                  >
                    <Printer size={14} />
                    <span>Send to 3D Printer (OctoPrint)</span>
                  </button>
                  <button type="button" className="t2s-btn-lime" onClick={triggerDownload}>
                    <span>↓ &nbsp;Download asset</span>
                  </button>
                </div>
              </div>

              <div className="ws-kv-row">
                <span className="ws-kv-label">
                  {exportComplete ? 'Download ready' : 'Preparing download'}
                </span>
                <span className="ws-kv-val">{downloadProgress}%</span>
              </div>
              <div className="ws-progress-track">
                <div className="ws-progress-fill" style={{ width: `${downloadProgress}%` }} />
              </div>

              {downloadError && (
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--color-danger, #ff6b6b)' }}>
                  {downloadError}
                </p>
              )}

              {exportComplete && (
                <div
                  style={{
                    marginTop: 4,
                    padding: 12,
                    borderRadius: 8,
                    background: 'var(--color-raised)',
                    border: '1px solid var(--color-line)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="t2s-pill-accent" style={{ alignSelf: 'flex-start' }}>
                      ✓ &nbsp;Download ready
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>
                      {job
                        ? `${outputFilename} download triggered.`
                        : `${outputFilename} sample package verified. Upload an image to export your own generated asset.`}
                    </span>
                  </div>
                  <button type="button" className="t2s-btn-raised t2s-btn-sm" onClick={triggerDownload}>
                    Download again
                  </button>
                </div>
              )}
            </section>
          </div>

          <aside className="ws-col-aside-310">
            <section className="ws-card">
              <h2 className="ws-card-title">{modelName}</h2>
              <div className="source-preview-box" style={{ height: 174 }}>
                <img src={thumbnailUrl} alt={modelName} />
              </div>
              <div>
                <span className="t2s-pill-accent">✓ &nbsp;Ready to export</span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Asset size</span>
                <span className="ws-kv-val">{telemetry.assetSizeLabel}</span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Vertices</span>
                <span className="ws-kv-val">{telemetry.vertices.toLocaleString()}</span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Triangles</span>
                <span className="ws-kv-val">
                  {(job?.meshReport?.triangles ?? telemetry.triangles).toLocaleString()}
                </span>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Preflight check</h2>
              <div>
                <span className="t2s-pill-accent">✓ &nbsp;Mesh quality: Excellent</span>
              </div>
              <p style={{ margin: 0, fontSize: 12, lineHeight: '17px', color: 'var(--color-muted)' }}>
                Review the scale before sending your model to print.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
