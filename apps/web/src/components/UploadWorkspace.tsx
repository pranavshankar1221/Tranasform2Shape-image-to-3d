import { useState } from 'react';
import { Images, LoaderCircle, Sparkles, TriangleAlert, Type, Upload } from 'lucide-react';
import { figmaSvgs } from '../assets/figmaAssets';
import { SAMPLE_PROJECTS } from '../data/samples';
import type { MultiImageView } from '../lib/api';
import type { GenerationEngineChoice, InputMode, SampleProject } from '../types/workspace';

type UploadWorkspaceProps = {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  engine: GenerationEngineChoice;
  onEngineChange: (engine: GenerationEngineChoice) => void;
  file?: File;
  previewUrl: string;
  multiFiles: File[];
  multiViews: MultiImageView[];
  prompt: string;
  onPromptChange: (prompt: string) => void;
  onPickSingle: (file?: File) => void;
  onPickMulti: (files: FileList | null) => void;
  onMultiViewChange: (index: number, view: MultiImageView) => void;
  selectedSample: SampleProject;
  onSelectSample: (sample: SampleProject) => void;
  usingSample: boolean;
  submitting: boolean;
  uploadProgress: number;
  error: string;
  onClearError: () => void;
  onContinue: () => void;
  onCancelUpload: () => void;
};

export default function UploadWorkspace({
  inputMode,
  onInputModeChange,
  engine,
  onEngineChange,
  file,
  previewUrl,
  multiFiles,
  multiViews,
  prompt,
  onPromptChange,
  onPickSingle,
  onPickMulti,
  onMultiViewChange,
  selectedSample,
  onSelectSample,
  usingSample,
  submitting,
  uploadProgress,
  error,
  onClearError,
  onContinue,
  onCancelUpload,
}: UploadWorkspaceProps) {
  const [dragging, setDragging] = useState(false);

  const activeFileName = file
    ? file.name
    : inputMode === 'multi' && multiFiles.length
      ? `${multiFiles.length} angle images`
      : inputMode === 'text'
        ? 'text-prompt.txt'
        : selectedSample.fileName;

  const activeFileMeta = file
    ? `${file.type === 'image/png' ? 'PNG' : 'JPG'}  ·  ${(file.size / (1024 * 1024)).toFixed(1)} MB`
    : inputMode === 'multi' && multiFiles.length
      ? `${multiFiles.length} files  ·  Multi-view`
      : inputMode === 'text'
        ? `${prompt.trim().length} chars  ·  Text-to-3D`
        : selectedSample.fileInfo;

  const activePreviewImage =
    inputMode === 'single'
      ? previewUrl || selectedSample.image
      : inputMode === 'multi' && multiFiles[0]
        ? previewUrl || selectedSample.image
        : selectedSample.image;

  const detectedLabel =
    inputMode === 'text'
      ? prompt.trim().length >= 4
        ? '✓ Prompt validated'
        : 'Enter a description'
      : inputMode === 'multi'
        ? multiFiles.length >= 2
          ? `✓ ${multiFiles.length} angles ready`
          : 'Select 2–4 angles'
        : file
          ? '✓ Image validated'
          : `✓ ${selectedSample.name.replace(/\s+model$/i, '')} detected`;

  const canContinue =
    !submitting &&
    (inputMode === 'single'
      ? Boolean(file) || usingSample
      : inputMode === 'text'
        ? prompt.trim().length >= 4
        : multiFiles.length >= 2);

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">01 / IMAGE TO 3D</span>
          <h1 className="ws-toolbar-title ws-toolbar-title-lg">Upload an image</h1>
          <p className="ws-toolbar-sub">Start a new model with a product photo or a sample.</p>
        </div>

        <div className="ws-toolbar-actions">
          <div className="upload-tabs" role="group" aria-label="Generation engine">
            <button
              type="button"
              className={`upload-tab-btn ${engine === 'draft' ? 'is-active' : ''}`}
              onClick={() => onEngineChange('draft')}
            >
              <Sparkles size={13} />
              <span>Draft · T4</span>
            </button>
            <button
              type="button"
              className={`upload-tab-btn ${engine === 'studio' ? 'is-active' : ''}`}
              onClick={() => onEngineChange('studio')}
            >
              <span>Studio · Tripo</span>
            </button>
          </div>
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="ws-stepper" aria-label="Creation steps">
          <div className="ws-step-pill is-active">01 &nbsp;Upload</div>
          <div className="ws-step-pill">02 &nbsp;Recognize</div>
          <div className="ws-step-pill">03 &nbsp;Generate</div>
          <div className="ws-step-pill">04 &nbsp;Inspect</div>
        </div>

        <div className="upload-mode-bar">
          <div className="upload-tabs" role="tablist" aria-label="Input mode">
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'single'}
              className={`upload-tab-btn ${inputMode === 'single' ? 'is-active' : ''}`}
              onClick={() => onInputModeChange('single')}
            >
              <Upload size={14} />
              <span>Single image</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              className={`upload-tab-btn ${inputMode === 'text' ? 'is-active' : ''}`}
              onClick={() => onInputModeChange('text')}
            >
              <Type size={14} />
              <span>Text to 3D</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'multi'}
              className={`upload-tab-btn ${inputMode === 'multi' ? 'is-active' : ''}`}
              onClick={() => onInputModeChange('multi')}
            >
              <Images size={14} />
              <span>Multi-image</span>
            </button>
          </div>
        </div>

        <div className="ws-two-col">
          <div className="ws-col-flex">
            {inputMode === 'single' && (
              <label
                className={`upload-dropzone ${dragging ? 'is-dragging' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  onPickSingle(e.dataTransfer.files[0]);
                }}
              >
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={(e) => onPickSingle(e.target.files?.[0])}
                />
                <img
                  src={figmaSvgs.uploadCloud}
                  alt=""
                  width={44}
                  height={44}
                  style={{ width: 44, height: 44, display: 'block' }}
                />
                <h2 className="upload-dropzone-title">
                  {file ? file.name : 'Drag and drop your image here'}
                </h2>
                <p className="upload-dropzone-sub">
                  Choose a clear, well-lit photo of a single object.
                </p>
                <span className="t2s-btn-lime">↑ &nbsp;Browse files</span>
                <span className="upload-dropzone-meta">JPG or PNG &nbsp;·&nbsp; Up to 12 MB</span>
              </label>
            )}

            {inputMode === 'text' && (
              <div className="ws-card">
                <h2 className="ws-card-title">Describe your 3D model</h2>
                <textarea
                  className="ws-textarea"
                  maxLength={1000}
                  value={prompt}
                  onChange={(e) => onPromptChange(e.target.value)}
                  placeholder="A sculpted matte olive running sneaker with cream suede panels and a chunky sole…"
                />
                <div className="ws-kv-row ws-kv-row-sm">
                  <span className="ws-kv-label">
                    Be specific about silhouette, materials, and surface details.
                  </span>
                  <span className="ws-kv-val">{prompt.length} / 1000</span>
                </div>
              </div>
            )}

            {inputMode === 'multi' && (
              <div className="ws-card">
                <label className="upload-dropzone" style={{ minHeight: 210 }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    multiple
                    onChange={(e) => onPickMulti(e.target.files)}
                  />
                  <img
                    src={figmaSvgs.uploadCloud}
                    alt=""
                    width={44}
                    height={44}
                    style={{ width: 44, height: 44, display: 'block' }}
                  />
                  <h2 className="upload-dropzone-title">
                    {multiFiles.length
                      ? `${multiFiles.length} angle images selected`
                      : 'Add 2–4 photos of one object'}
                  </h2>
                  <p className="upload-dropzone-sub">
                    Include a front view and distinct side/back angles.
                  </p>
                  <span className="t2s-btn-lime">↑ &nbsp;Select angle photos</span>
                </label>

                {multiFiles.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {multiFiles.map((img, index) => (
                      <div className="ws-kv-row" key={`${img.name}-${index}`}>
                        <span
                          className="ws-kv-label"
                          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          {img.name}
                        </span>
                        <select
                          aria-label={`Angle for ${img.name}`}
                          className="ws-select"
                          style={{ width: 120, padding: '6px 8px', fontSize: 12 }}
                          value={multiViews[index]}
                          onChange={(e) =>
                            onMultiViewChange(index, e.target.value as MultiImageView)
                          }
                        >
                          <option value="front">Front</option>
                          <option value="left">Left</option>
                          <option value="back">Back</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="ws-card" role="alert">
                <span className="t2s-pill-bad" style={{ alignSelf: 'flex-start' }}>
                  <TriangleAlert size={12} />
                  <span>! &nbsp;Validation</span>
                </span>
                <h3 className="ws-card-title">Unsupported or invalid input</h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--color-muted)' }}>{error}</p>
                <div>
                  <button type="button" className="t2s-btn-raised t2s-btn-sm" onClick={onClearError}>
                    Choose another file
                  </button>
                </div>
              </div>
            )}

            <section className="ws-card">
              <h2 className="ws-card-title">Try a sample</h2>
              <div className="sample-grid">
                {SAMPLE_PROJECTS.map((sample) => {
                  const isSelected = usingSample && selectedSample.id === sample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      className={`sample-tile ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => onSelectSample(sample)}
                    >
                      <img
                        className="sample-tile-img"
                        src={sample.image}
                        alt={sample.name}
                        draggable={false}
                      />
                      <span className="sample-tile-name">
                        {sample.name.replace(/\s+model$/i, '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right column: Source preview + AI object recognition */}
          <aside className="ws-col-aside-324">
            <section className="ws-card">
              <h2 className="ws-card-title">Source preview</h2>
              <div className="source-preview-box">
                {inputMode === 'text' ? (
                  <div style={{ padding: 16, fontSize: 12, color: '#adb7b3', lineHeight: 1.55 }}>
                    {prompt.trim() || 'Your text prompt preview will appear here.'}
                  </div>
                ) : (
                  <img src={activePreviewImage} alt="Source object preview" />
                )}
              </div>

              <div className="ws-kv-row">
                <span className="ws-kv-label">File</span>
                <span className="ws-kv-val">{activeFileName}</span>
              </div>
              <div className="ws-kv-row">
                <span className="ws-kv-label">Type / size</span>
                <span className="ws-kv-val">{activeFileMeta}</span>
              </div>

              {submitting ? (
                <>
                  <span className="t2s-pill-accent" style={{ alignSelf: 'flex-start' }}>
                    <LoaderCircle size={12} className="t2s-spin" />
                    <span>Uploading</span>
                  </span>
                  <div className="ws-kv-row">
                    <span className="ws-kv-label">Uploading image…</span>
                    <span className="ws-kv-val">{uploadProgress}%</span>
                  </div>
                  <div className="ws-progress-track">
                    <div className="ws-progress-fill" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <button
                    type="button"
                    className="t2s-btn-raised t2s-btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={onCancelUpload}
                  >
                    Cancel upload
                  </button>
                </>
              ) : (
                <>
                  <span className="t2s-pill-accent" style={{ alignSelf: 'flex-start' }}>
                    ✓ &nbsp;File validated
                  </span>
                  <div className="ws-kv-row">
                    <span className="ws-kv-label">Upload complete</span>
                    <span className="ws-kv-val">100%</span>
                  </div>
                  <div className="ws-progress-track">
                    <div className="ws-progress-fill" style={{ width: '100%' }} />
                  </div>
                </>
              )}
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">AI object recognition</h2>
              <span className="t2s-pill-accent" style={{ alignSelf: 'flex-start' }}>
                {detectedLabel}
              </span>
              <p style={{ margin: 0, fontSize: 12, lineHeight: '17px', color: 'var(--color-muted)' }}>
                Confirm the object in the generation workspace before starting.
              </p>
              <div>
                <button
                  type="button"
                  className="t2s-btn-lime"
                  disabled={!canContinue}
                  onClick={onContinue}
                >
                  <span>{submitting ? 'Starting…' : 'Continue to generation'}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
