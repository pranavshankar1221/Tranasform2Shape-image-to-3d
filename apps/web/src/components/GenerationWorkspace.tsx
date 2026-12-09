import { TriangleAlert } from 'lucide-react';
import type { JobResponse, JobStatus } from '../lib/api';
import type { GenerationEngineChoice, SampleProject } from '../types/workspace';

type GenerationWorkspaceProps = {
  job?: JobResponse;
  jobId: string;
  previewUrl: string;
  selectedSample: SampleProject;
  usingSample: boolean;
  engine: GenerationEngineChoice;
  onEngineChange: (engine: GenerationEngineChoice) => void;
  error: string;
  onCancelJob: () => void;
  onOpenEditor: () => void;
};

const PIPELINE_STAGES: {
  key: string;
  title: string;
  description: string;
  doneDesc: string;
}[] = [
  {
    key: 'validate',
    title: 'Validate image',
    description: 'Checking source resolution and format',
    doneDesc: 'Source accepted',
  },
  {
    key: 'recognize',
    title: 'Recognize subject',
    description: 'Identifying object category & scale',
    doneDesc: 'Subject identified',
  },
  {
    key: 'reconstruct',
    title: 'Reconstruct geometry',
    description: 'Building the editable mesh',
    doneDesc: 'Geometry reconstructed',
  },
  {
    key: 'textures',
    title: 'Bake textures',
    description: 'Waiting for geometry',
    doneDesc: 'Surface textures baked',
  },
  {
    key: 'finalize',
    title: 'Finalize model',
    description: 'Waiting for textures',
    doneDesc: 'Ready for 3D workspace',
  },
];

function statusToStepIndex(status?: JobStatus, usingSample?: boolean): number {
  if (usingSample) return 2; // Figma 03 Generation workspace shows stage 03 Reconstruct geometry active at 68%
  if (!status || status === 'QUEUED') return 1;
  if (status === 'PREPROCESSING') return 1;
  if (status === 'RECONSTRUCTING') return 2;
  if (status === 'EXPORTING') return 3;
  if (status === 'READY') return 5;
  return 2;
}

export default function GenerationWorkspace({
  job,
  jobId,
  previewUrl,
  selectedSample,
  usingSample,
  engine,
  onEngineChange,
  error,
  onCancelJob,
  onOpenEditor,
}: GenerationWorkspaceProps) {
  const status = job?.status;
  const isFailed = status === 'FAILED';
  const isReady = status === 'READY';
  const activeStep = statusToStepIndex(status, usingSample);

  const progressPct = isReady
    ? 100
    : usingSample
      ? 68
      : status === 'EXPORTING'
        ? 86
        : status === 'RECONSTRUCTING'
          ? 68
          : status === 'PREPROCESSING'
            ? 36
            : 18;

  const modelName =
    job?.recognition?.objectName ||
    (usingSample ? selectedSample.name : 'Custom 3D model');
  const displayJobId = jobId ? jobId.slice(-8).toUpperCase() : selectedSample.id;
  const dims = job?.recognition?.estimatedDimensionsMm
    ? `${job.recognition.estimatedDimensionsMm.length ?? 200} × ${job.recognition.estimatedDimensionsMm.width ?? 120} × ${job.recognition.estimatedDimensionsMm.height ?? 100} mm`
    : `${selectedSample.dimensions.length} × ${selectedSample.dimensions.width} × ${selectedSample.dimensions.height} mm`;

  const displayImage = job?.assets.cutoutUrl || job?.assets.sourceUrl || previewUrl || selectedSample.image;

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">02 / IMAGE TO 3D</span>
          <h1 className="ws-toolbar-title ws-toolbar-title-lg">Generation workspace</h1>
          <p className="ws-toolbar-sub">
            {modelName} &nbsp;/&nbsp; Job {displayJobId}
          </p>
        </div>

        <div className="ws-toolbar-actions">
          <button type="button" className="t2s-btn-raised t2s-btn-sm" onClick={onCancelJob}>
            Cancel job
          </button>
          {(isReady || usingSample) && (
            <button type="button" className="t2s-btn-lime t2s-btn-sm" onClick={onOpenEditor}>
              <span>Open 3D editor</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="ws-stepper" aria-label="Creation steps">
          <div className="ws-step-pill is-done">✓ &nbsp;Upload</div>
          <div className="ws-step-pill is-done">✓ &nbsp;Recognize</div>
          <div className="ws-step-pill is-active">03 &nbsp;Generate</div>
          <div className="ws-step-pill">04 &nbsp;Inspect</div>
        </div>

        <div className="ws-two-col">
          <div className="ws-col-flex">
            <section className="ws-card">
              <h2 className="ws-card-title">
                {isFailed
                  ? 'Generation failed'
                  : isReady
                    ? 'Your model is ready'
                    : 'Generating your model'}
              </h2>

              <div>
                {isFailed ? (
                  <span className="t2s-pill-bad">
                    <TriangleAlert size={12} />
                    <span>Needs attention</span>
                  </span>
                ) : (
                  <span className="t2s-pill-accent">
                    <span className={`t2s-dot ${!isReady ? 't2s-dot-pulse' : ''}`} />
                    <span>{isReady ? 'Ready' : 'Processing'}</span>
                  </span>
                )}
              </div>

              <p style={{ margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-muted)' }}>
                {isFailed
                  ? error || 'The reconstruction worker reported an error.'
                  : `Reconstructing the ${modelName.toLowerCase()} geometry from your source input.`}
              </p>

              <div className="ws-kv-row">
                <span className="ws-kv-label">Overall progress</span>
                <span className="ws-kv-val">{progressPct}%</span>
              </div>
              <div className="ws-progress-track">
                <div className="ws-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Processing stages</h2>
              {PIPELINE_STAGES.map((stage, idx) => {
                const isDone = activeStep > idx;
                const isCurrent = !isFailed && activeStep === idx;
                return (
                  <div
                    key={stage.key}
                    className={`gen-stage-row ${isCurrent ? 'is-active' : ''}`}
                  >
                    <span className="gen-stage-badge">
                      {isDone ? '✓' : `0${idx + 1}`}
                    </span>
                    <div className="gen-stage-copy">
                      <b>{stage.title}</b>
                      <small>{isDone ? stage.doneDesc : stage.description}</small>
                    </div>
                    <span className="gen-stage-status">
                      {isDone ? 'Done' : isCurrent ? 'In progress' : 'Queued'}
                    </span>
                  </div>
                );
              })}

              {error && !isFailed && (
                <p style={{ margin: 0, fontSize: 12, color: 'var(--color-warn)' }}>{error}</p>
              )}
            </section>
          </div>

          <aside className="ws-col-aside-350">
            <section className="ws-card">
              <h2 className="ws-card-title">Recognition results</h2>
              <div className="source-preview-box" style={{ height: 134 }}>
                <img src={displayImage} alt={modelName} />
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Object</span>
                <span className="ws-kv-val">{modelName}</span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Confidence</span>
                <span className="ws-kv-val">
                  {usingSample ? `${selectedSample.confidence}%` : job?.recognition ? '96%' : '—'}
                </span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>
                Estimated dimensions
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">W × H × D</span>
                <span className="ws-kv-val">{dims}</span>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Generation engine</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <label
                  htmlFor="gen-engine-select"
                  style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-muted)' }}
                >
                  Selected engine
                </label>
                <select
                  id="gen-engine-select"
                  className="ws-select"
                  value={engine}
                  onChange={(e) => onEngineChange(e.target.value as GenerationEngineChoice)}
                >
                  <option value="draft">Microsoft TRELLIS · Kaggle / T4</option>
                  <option value="studio">Tripo v3.5 · Studio API</option>
                </select>
              </div>
              <p style={{ margin: 0, fontSize: 12, lineHeight: '17px', color: 'var(--color-muted)' }}>
                Runs via Microsoft TRELLIS (with TripoSR T4 &amp; Tripo v3.5 fallback).
              </p>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Job status</h2>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Status</span>
                <span className="ws-kv-val">
                  {isReady ? 'Ready' : isFailed ? 'Failed' : 'Processing'}
                </span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Job ID</span>
                <span className="ws-kv-val">{displayJobId}</span>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
