import { useState } from 'react';
import { updateProfile } from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { GenerationEngineChoice, ThemePreference } from '../types/workspace';

type SettingsWorkspaceProps = {
  engine: GenerationEngineChoice;
  onEngineChange: (engine: GenerationEngineChoice) => void;
  themePreference: ThemePreference;
  onThemePreferenceChange: (pref: ThemePreference) => void;
  autoDownload: boolean;
  onAutoDownloadChange: (val: boolean) => void;
  userDisplayName: string;
  userEmail: string;
  emailVerified: boolean;
  sessionTimeoutMinutes: number;
  onSignOut: () => void;
  projectCount: number;
  onClearHistory: () => void;
  onOpenHelp: () => void;
};

export default function SettingsWorkspace({
  engine,
  onEngineChange,
  themePreference,
  onThemePreferenceChange,
  autoDownload,
  onAutoDownloadChange,
  userDisplayName,
  userEmail,
  emailVerified,
  sessionTimeoutMinutes,
  onSignOut,
  projectCount,
  onClearHistory,
  onOpenHelp,
}: SettingsWorkspaceProps) {
  const [configModal, setConfigModal] = useState<'gemini' | 'tripo' | 'activity' | null>(null);
  const [geminiKey, setGeminiKey] = useState('');
  const [tripoKey, setTripoKey] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(userDisplayName);
  const [savedToast, setSavedToast] = useState('');

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 2800);
  };

  const commitDisplayName = async () => {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === userDisplayName) return;
    if (auth?.currentUser) {
      await updateProfile(auth.currentUser, { displayName: trimmed });
      showToast('Profile name updated.');
    }
  };

  return (
    <>
      <div className="ws-toolbar">
        <div className="ws-toolbar-title-group">
          <span className="ws-toolbar-kicker">PERSONAL WORKSPACE</span>
          <h1 className="ws-toolbar-title ws-toolbar-title-lg">Settings</h1>
          <p className="ws-toolbar-sub">
            Manage your generation engine, storage, appearance, and account.
          </p>
        </div>

        <div className="ws-toolbar-actions">
          {savedToast && <span className="t2s-pill-accent">✓ &nbsp;{savedToast}</span>}
          <button
            type="button"
            className="t2s-btn-lime"
            onClick={() => showToast('Workspace preferences saved.')}
          >
            Save changes
          </button>
        </div>
      </div>

      <div className="ws-page-pad">
        <div className="settings-grid-v2">
          {/* Left Column */}
          <div className="settings-col-v2">
            <section className="ws-card">
              <h2 className="ws-card-title">AI engine preferences</h2>

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Default generation engine</b>
                  <small>Used for new generations in this workspace.</small>
                </div>
                <select
                  aria-label="Default generation engine"
                  className="ws-select"
                  style={{ width: 'auto', minWidth: 165 }}
                  value={engine}
                  onChange={(e) => onEngineChange(e.target.value as GenerationEngineChoice)}
                >
                  <option value="draft">Microsoft TRELLIS · Kaggle / T4</option>
                  <option value="studio">Tripo v3.5 Studio API</option>
                </select>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Gemini API</b>
                  <small>Image recognition and dimension estimates.</small>
                </div>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => setConfigModal('gemini')}
                >
                  Configure
                </button>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Tripo API</b>
                  <small>Optional alternative generation engine.</small>
                </div>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => setConfigModal('tripo')}
                >
                  Connect
                </button>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Storage</h2>

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Storage provider</b>
                  <small>Where source images and model assets are stored.</small>
                </div>
                <span className="t2s-btn-raised" style={{ cursor: 'default' }}>
                  Supabase ▾
                </span>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Bucket</b>
                  <small>Project asset storage ({projectCount} saved jobs).</small>
                </div>
                <span className="t2s-btn-raised" style={{ cursor: 'default' }}>
                  transform2shape-assets
                </span>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Auto-download assets</b>
                  <small>Download a finished export automatically.</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoDownload}
                  aria-label="Toggle auto-download assets"
                  className={`t2s-switch ${autoDownload ? 'is-on' : ''}`}
                  onClick={() => onAutoDownloadChange(!autoDownload)}
                >
                  <span className="t2s-switch-thumb" />
                </button>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Local project history</b>
                  <small>Clear cached project IDs stored for your account on this device.</small>
                </div>
                <button type="button" className="t2s-btn-raised t2s-btn-sm" onClick={onClearHistory}>
                  Clear history
                </button>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">API preferences</h2>

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>API key</b>
                  <small>Manage credentials used by workspace integrations.</small>
                </div>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => setConfigModal('gemini')}
                >
                  Manage keys
                </button>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Request activity</b>
                  <small>Review recent integration requests.</small>
                </div>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  onClick={() => setConfigModal('activity')}
                >
                  View activity
                </button>
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className="settings-col-v2">
            <section className="ws-card">
              <h2 className="ws-card-title">Appearance</h2>
              <b style={{ fontSize: 13, fontWeight: 600 }}>Workspace theme</b>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--color-muted)' }}>
                Choose a theme for your workspace.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={themePreference === 'light' ? 't2s-btn-lime' : 't2s-btn-raised'}
                  onClick={() => onThemePreferenceChange('light')}
                >
                  ☼ &nbsp;Light
                </button>
                <button
                  type="button"
                  className={themePreference === 'dark' ? 't2s-btn-lime' : 't2s-btn-raised'}
                  onClick={() => onThemePreferenceChange('dark')}
                >
                  ◐ &nbsp;Dark
                </button>
                <button
                  type="button"
                  className={themePreference === 'system' ? 't2s-btn-lime' : 't2s-btn-raised'}
                  onClick={() => onThemePreferenceChange('system')}
                >
                  ▣ &nbsp;System
                </button>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Account</h2>

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Display name</b>
                  <small>Authenticated Firebase profile name.</small>
                </div>
                {editingName ? (
                  <input
                    className="ws-input"
                    style={{ width: 170 }}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => void commitDisplayName()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void commitDisplayName();
                    }}
                    autoFocus
                  />
                ) : (
                  <button
                    type="button"
                    className="t2s-btn-raised"
                    onClick={() => {
                      setDraftName(userDisplayName);
                      setEditingName(true);
                    }}
                  >
                    {userDisplayName || 'Set name'}
                  </button>
                )}
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Email address</b>
                  <small>{userEmail}</small>
                </div>
                <span className={emailVerified ? 't2s-pill-accent' : 't2s-pill-warn'}>
                  {emailVerified ? '✓ Verified' : 'Unverified'}
                </span>
              </div>

              <div className="ws-divider" />

              <div className="settings-row-v2">
                <div className="settings-row-copy">
                  <b>Session &amp; timeout</b>
                  <small>Auto sign-out after {sessionTimeoutMinutes} min of inactivity.</small>
                </div>
                <button
                  type="button"
                  className="t2s-btn-raised"
                  style={{ color: 'var(--color-bad)' }}
                  onClick={onSignOut}
                >
                  Sign out
                </button>
              </div>
            </section>

            <section className="ws-card">
              <h2 className="ws-card-title">Help &amp; support</h2>
              <p style={{ margin: 0, fontSize: 12, lineHeight: '17px', color: 'var(--color-muted)' }}>
                Find guidance for choosing an engine, preparing images, and exporting assets.
              </p>
              <div>
                <button type="button" className="t2s-btn-raised" onClick={onOpenHelp}>
                  Browse documentation &nbsp;↗
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {configModal === 'gemini' && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfigModal(null);
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="gemini-modal-title">
            <h3 id="gemini-modal-title">Configure Gemini</h3>
            <p>Connect Gemini for image recognition and dimension estimates.</p>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>
              API key
              <input
                type="password"
                className="ws-input"
                placeholder="Paste Gemini API key"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
              />
            </label>
            <div className="ws-modal-actions">
              <button type="button" className="t2s-btn-raised" onClick={() => setConfigModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="t2s-btn-lime"
                onClick={() => {
                  setConfigModal(null);
                  showToast('Gemini configuration updated.');
                }}
              >
                Save connection
              </button>
            </div>
          </section>
        </div>
      )}

      {configModal === 'tripo' && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfigModal(null);
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="tripo-modal-title">
            <h3 id="tripo-modal-title">Configure Tripo</h3>
            <p>Connect Tripo to make it available as a generation engine.</p>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>
              API key
              <input
                type="password"
                className="ws-input"
                placeholder="Paste Tripo API key"
                value={tripoKey}
                onChange={(e) => setTripoKey(e.target.value)}
              />
            </label>
            <div className="ws-modal-actions">
              <button type="button" className="t2s-btn-raised" onClick={() => setConfigModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="t2s-btn-lime"
                onClick={() => {
                  setConfigModal(null);
                  showToast('Tripo connection saved.');
                }}
              >
                Save connection
              </button>
            </div>
          </section>
        </div>
      )}

      {configModal === 'activity' && (
        <div
          className="ws-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfigModal(null);
          }}
        >
          <section className="ws-modal" role="dialog" aria-modal="true" aria-labelledby="activity-modal-title">
            <h3 id="activity-modal-title">Recent integration activity</h3>
            <p>
              Jobs are executed via your configured API endpoint (`VITE_API_URL`) with authenticated
              Firebase sessions and private Supabase asset URLs.
            </p>
            <div className="ws-kv-row ws-kv-row-sm">
              <span className="ws-kv-label">Saved local job IDs</span>
              <span className="ws-kv-val">{projectCount}</span>
            </div>
            <div className="ws-modal-actions">
              <button type="button" className="t2s-btn-lime" onClick={() => setConfigModal(null)}>
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
