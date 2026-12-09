import { useEffect, useState } from 'react';
import { Images, LoaderCircle, Sparkles, TriangleAlert, Type, Upload, X } from 'lucide-react';
import { figmaSvgs } from '../assets/figmaAssets';
import { SAMPLE_PROJECTS } from '../data/samples';
import type { MultiImageView } from '../lib/api';
import type { GenerationEngineChoice, InputMode, SampleProject } from '../types/workspace';

const MULTI_VIEW_SLOTS: {
  view: MultiImageView;
  label: string;
  required: boolean;
  hint: string;
}[] = [
  { view: 'front', label: 'Front', required: true, hint: 'Primary facing shot' },
  { view: 'left', label: 'Left', required: false, hint: '90° left profile' },
  { view: 'right', label: 'Right', required: false, hint: '90° right profile' },
  { view: 'back', label: 'Back', required: false, hint: '180° rear angle' },
];

const TEXT_STYLE_PRESETS = [
  { id: '', label: 'Default' },
  { id: 'Product Photography', label: 'Product Photo' },
  { id: 'Realistic PBR', label: 'Realistic PBR' },
  { id: 'Stylized Game Asset', label: 'Stylized' },
  { id: '3D Printable Matte Clay', label: 'Printable Clay' },
  { id: 'Precision Mechanical CAD', label: 'Mechanical CAD' },
];

type UploadWorkspaceProps = {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  engine: GenerationEngineChoice;
  onEngineChange: (engine: GenerationEngineChoice) => void;
  file?: File;
  previewUrl: string;
  multiSlots: Partial<Record<MultiImageView, File>>;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  stylePreset: string;
  onStylePresetChange: (preset: string) => void;
  onPickSingle: (file?: File) => void;
  onPickMultiSlot: (view: MultiImageView, file?: File) => void;
  onClearMultiSlot: (view: MultiImageView) => void;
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
  multiSlots,
  prompt,
  onPromptChange,
  stylePreset,
  onStylePresetChange,
  onPickSingle,
  onPickMultiSlot,
  onClearMultiSlot,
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
  const [slotUrls, setSlotUrls] = useState<Partial<Record<MultiImageView, string>>>({});

  useEffect(() => {
    const nextUrls: Partial<Record<MultiImageView, string>> = {};
    const toRevoke: string[] = [];
    for (const slot of MULTI_VIEW_SLOTS) {
      const slotFile = multiSlots[slot.view];
      if (slotFile) {
        const objectUrl = URL.createObjectURL(slotFile);
        nextUrls[slot.view] = objectUrl;
        toRevoke.push(objectUrl);
      }
    }
    setSlotUrls(nextUrls);
    return () => {
      for (const url of toRevoke) URL.revokeObjectURL(url);
    };
  }, [multiSlots]);

  const filledMultiCount = MULTI_VIEW_SLOTS.filter((s) => Boolean(multiSlots[s.view])).length;
  const hasRequiredFront = Boolean(multiSlots.front);

  const activeFileName = file
    ? file.name
    : inputMode === 'multi' && filledMultiCount
      ? `${filledMultiCount} angle images`
      : inputMode === 'text'
        ? 'text-prompt.txt'
        : selectedSample.fileName;

  const activeFileMeta = file
    ? `${file.type === 'image/png' ? 'PNG' : 'JPG'}  ·  ${(file.size / (1024 * 1024)).toFixed(1)} MB`
    : inputMode === 'multi' && filledMultiCount
      ? `${filledMultiCount} angles  ·  Multi-View PBR`
      : inputMode === 'text'
        ? `${prompt.trim().length} chars${stylePreset ? `  ·  ${stylePreset}` : '  ·  Text-to-3D'}`
        : selectedSample.fileInfo;

  const activePreviewImage =
    inputMode === 'single'
      ? previewUrl || selectedSample.image
      : inputMode === 'multi'
        ? slotUrls.front ||
          slotUrls.left ||
          slotUrls.right ||
          slotUrls.back ||
          selectedSample.image
        : selectedSample.image;

  const detectedLabel =
    inputMode === 'text'
      ? prompt.trim().length >= 4
        ? '✓ Prompt validated'
        : 'Enter a description'
      : inputMode === 'multi'
        ? hasRequiredFront && filledMultiCount >= 2
          ? `✓ ${filledMultiCount} angles ready`
          : 'Front + 1–3 angles required'
        : file
          ? '✓ Image validated'
          : `✓ ${selectedSample.name.replace(/\s+model$/i, '')} detected`;

  const canContinue =
    !submitting &&
    (inputMode === 'single'
      ? Boolean(file) || usingSample
      : inputMode === 'text'
        ? prompt.trim().length >= 4
        : hasRequiredFront && filledMultiCount >= 2);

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
              <span>TRELLIS · Kaggle/T4</span>
            </button>
            <button
              type="button"
              className={`upload-tab-btn ${engine === 'studio' ? 'is-active' : ''}`}
              onClick={() => onEngineChange('studio')}
            >
              <span>Studio · Tripo API</span>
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
              <span>Multi-View (2–4 Angles)</span>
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
                <div className="ws-kv-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <h2 className="ws-card-title">Describe your 3D model</h2>
                  <span className="t2s-pill-accent">
                    {engine === 'studio' ? 'Tripo v3.5 API' : 'NVIDIA NIM · TRELLIS'}
                  </span>
                </div>
                <textarea
                  className="ws-textarea"
                  maxLength={1000}
                  value={prompt}
                  onChange={(e) => onPromptChange(e.target.value)}
                  placeholder="A sculpted matte olive running sneaker with cream suede panels and a chunky sole…"
                />
                <div className="ws-kv-row ws-kv-row-sm">
                  <span className="ws-kv-label">
                    Be concise (first 77 chars carry full weight in TRELLIS NIM).
                  </span>
                  <span className="ws-kv-val">{prompt.length} / 1000</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                  <span className="ws-kv-label" style={{ fontSize: 12, fontWeight: 600 }}>
                    Optional style preset
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {TEXT_STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={`upload-tab-btn ${stylePreset === preset.id ? 'is-active' : ''}`}
                        style={{ padding: '6px 11px', fontSize: 12 }}
                        onClick={() => onStylePresetChange(preset.id)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {inputMode === 'multi' && (
              <div className="ws-card">
                <div className="ws-kv-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <h2 className="ws-card-title">4-Angle Multi-View Upload</h2>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted)' }}>
                      Upload 2–4 photos of one object from consistent angles (Front is required).
                    </p>
                  </div>
                  <span className="t2s-pill-accent">
                    {filledMultiCount} / 4 angles
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                    gap: 12,
                  }}
                >
                  {MULTI_VIEW_SLOTS.map((slot) => {
                    const slotFile = multiSlots[slot.view];
                    const thumbUrl = slotUrls[slot.view];
                    return (
                      <div
                        key={slot.view}
                        style={{
                          position: 'relative',
                          borderRadius: 14,
                          border: slotFile
                            ? '1px solid var(--color-accent)'
                            : '1px dashed var(--color-line)',
                          background: 'var(--color-raised)',
                          backdropFilter: 'blur(14px)',
                          padding: 12,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          minHeight: 170,
                        }}
                      >
                        <div className="ws-kv-row ws-kv-row-sm">
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>
                            {slot.label}
                          </span>
                          {slot.required ? (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: 'rgba(167, 239, 89, 0.16)',
                                color: 'var(--color-accent)',
                              }}
                            >
                              Required
                            </span>
                          ) : (
                            <span style={{ fontSize: 10, color: 'var(--color-muted)' }}>Optional</span>
                          )}
                        </div>

                        {slotFile && thumbUrl ? (
                          <>
                            <div
                              style={{
                                height: 84,
                                borderRadius: 10,
                                overflow: 'hidden',
                                background: 'rgba(0, 0, 0, 0.25)',
                                display: 'grid',
                                placeItems: 'center',
                              }}
                            >
                              <img
                                src={thumbUrl}
                                alt={`${slot.label} view preview`}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              />
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 11,
                                  color: 'var(--color-muted)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                                title={slotFile.name}
                              >
                                {slotFile.name}
                              </span>
                              <button
                                type="button"
                                className="t2s-btn-raised t2s-btn-sm"
                                style={{ padding: '3px 6px' }}
                                aria-label={`Remove ${slot.label} image`}
                                onClick={() => onClearMultiSlot(slot.view)}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <label
                            style={{
                              flex: 1,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              cursor: 'pointer',
                              textAlign: 'center',
                              padding: '8px 4px',
                            }}
                          >
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                onPickMultiSlot(slot.view, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                            <Upload size={18} style={{ color: 'var(--color-accent)' }} />
                            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text)' }}>
                              Upload {slot.label}
                            </span>
                            <span style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                              {slot.hint}
                            </span>
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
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
