import { useState, type ReactNode } from 'react';
import { ChevronDown, LogOut, Menu, Settings, X } from 'lucide-react';
import {
  BrandLogoMark,
  CubeNavIcon,
  DownNavIcon,
  FolderNavIcon,
  GearNavIcon,
  HelpNavIcon,
  InspectNavIcon,
  SparkNavIcon,
  SunThemeIcon,
  UploadNavIcon,
} from '../assets/figmaAssets';
import type { ResolvedTheme, WorkspaceScreen } from '../types/workspace';

type WorkspaceShellProps = {
  activeScreen: Exclude<WorkspaceScreen, 'landing' | 'signin' | 'signup'>;
  breadcrumb: string;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onNavigate: (screen: WorkspaceScreen) => void;
  projectCount: number;
  userDisplayName: string;
  userEmail: string;
  userPhotoUrl?: string | null;
  onSignOut: () => void;
  onOpenHelp: () => void;
  children: ReactNode;
};

type NavItem = {
  id: Exclude<WorkspaceScreen, 'landing' | 'signin' | 'signup' | 'settings'>;
  label: string;
  icon: (props: { className?: string; size?: number }) => JSX.Element;
  badge?: number;
};

export default function WorkspaceShell({
  activeScreen,
  breadcrumb,
  theme,
  onToggleTheme,
  onNavigate,
  projectCount,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  onSignOut,
  onOpenHelp,
  children,
}: WorkspaceShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const labelName = userDisplayName || userEmail.split('@')[0] || 'User';
  const initials =
    labelName
      .trim()
      .split(/[\s._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const navItems: NavItem[] = [
    { id: 'projects', label: 'My projects', icon: FolderNavIcon, badge: projectCount },
    { id: 'upload', label: 'Image upload', icon: UploadNavIcon },
    { id: 'generate', label: 'Generation', icon: SparkNavIcon },
    { id: 'editor', label: '3D editor', icon: CubeNavIcon },
    { id: 'inspect', label: 'Model inspection', icon: InspectNavIcon },
    { id: 'export', label: 'Export', icon: DownNavIcon },
  ];

  const activeLabel =
    activeScreen === 'settings'
      ? 'Settings'
      : navItems.find((item) => item.id === activeScreen)?.label ?? 'Workspace';

  const selectScreen = (screen: WorkspaceScreen) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onNavigate(screen);
  };

  return (
    <div className="ws-shell">
      <header className="ws-topbar">
        <div className="ws-brand-area">
          <button
            type="button"
            className="ws-brand-btn"
            onClick={() => selectScreen('landing')}
            aria-label="Transform2Shape home"
          >
            <BrandLogoMark variant="workspace" />
            <span>
              Transform<span className="lp-brand-accent">2</span>Shape
            </span>
          </button>
          <span className="ws-breadcrumb-sep" aria-hidden="true">
            /
          </span>
          <span className="ws-breadcrumb">{breadcrumb}</span>
        </div>

        <nav className="ws-top-links" aria-label="Workspace quick tabs">
          <button
            type="button"
            className={activeScreen === 'projects' ? 'is-active' : ''}
            onClick={() => selectScreen('projects')}
          >
            Projects
          </button>
          <button
            type="button"
            className={activeScreen === 'upload' ? 'is-active' : ''}
            onClick={() => selectScreen('upload')}
          >
            Upload
          </button>
          <button
            type="button"
            className={activeScreen === 'editor' ? 'is-active' : ''}
            onClick={() => selectScreen('editor')}
          >
            3D Editor
          </button>
          <button
            type="button"
            className={activeScreen === 'export' ? 'is-active' : ''}
            onClick={() => selectScreen('export')}
          >
            Export
          </button>
        </nav>

        <div className="ws-utilities">
          <button
            type="button"
            className="ws-theme-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            <SunThemeIcon />
            <span className="ws-theme-label">{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="ws-account-btn"
              onClick={() => setAccountMenuOpen((v) => !v)}
              aria-expanded={accountMenuOpen}
              aria-label="Account menu"
            >
              {userPhotoUrl ? (
                <img
                  src={userPhotoUrl}
                  alt={labelName}
                  className="ws-account-badge"
                  style={{ objectFit: 'cover', padding: 0 }}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="ws-account-badge">{initials}</span>
              )}
              <span className="ws-account-name">
                {labelName}{' '}
                <ChevronDown size={13} style={{ display: 'inline', verticalAlign: '-2px' }} />
              </span>
            </button>

            {accountMenuOpen && (
              <div className="ws-account-popover" role="menu">
                <div className="ws-account-popover-head">
                  <b>{labelName}</b>
                  <small>{userEmail}</small>
                </div>
                <div className="ws-sidebar-sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="ws-popover-item"
                  onClick={() => selectScreen('settings')}
                >
                  <Settings size={14} />
                  <span>Workspace settings</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="ws-popover-item is-danger"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    onSignOut();
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="ws-body">
        <aside className="ws-sidebar" aria-label="Workspace navigation">
          <div className="ws-sidebar-label">W O R K S P A C E</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`ws-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => selectScreen(item.id)}
                title={item.label}
                aria-current={active ? 'page' : undefined}
              >
                <Icon />
                <span className="ws-nav-label">{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="ws-nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
          <div className="ws-sidebar-sep" />
          <button
            type="button"
            className={`ws-nav-item ${activeScreen === 'settings' ? 'is-active' : ''}`}
            onClick={() => selectScreen('settings')}
            title="Settings"
            aria-current={activeScreen === 'settings' ? 'page' : undefined}
          >
            <GearNavIcon />
            <span className="ws-nav-label">Settings</span>
          </button>
          <button
            type="button"
            className="ws-nav-item"
            onClick={onOpenHelp}
            title="Help & support"
          >
            <HelpNavIcon />
            <span className="ws-nav-label">Help &amp; support</span>
          </button>
        </aside>

        {/* Mobile collapsed workspace bar */}
        <div className="ws-mobile-bar">
          <span className="t2s-pill-accent">{activeLabel}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="t2s-btn-raised t2s-btn-sm"
              onClick={onOpenHelp}
              style={{ padding: '6px 10px' }}
            >
              <HelpNavIcon size={15} />
              <span>Help</span>
            </button>
            <button
              type="button"
              className="t2s-btn-raised t2s-btn-sm"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle workspace menu"
              style={{ padding: '6px 10px' }}
            >
              {mobileMenuOpen ? <X size={15} /> : <Menu size={15} />}
              <span>Menu</span>
            </button>
          </div>

          {mobileMenuOpen && (
            <nav className="ws-mobile-drawer" aria-label="Mobile workspace navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ws-nav-item ${active ? 'is-active' : ''}`}
                    onClick={() => selectScreen(item.id)}
                  >
                    <Icon />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <div className="ws-sidebar-sep" />
              <button
                type="button"
                className={`ws-nav-item ${activeScreen === 'settings' ? 'is-active' : ''}`}
                onClick={() => selectScreen('settings')}
              >
                <GearNavIcon />
                <span>Settings</span>
              </button>
              <button
                type="button"
                className="ws-nav-item"
                style={{ color: 'var(--color-bad)' }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
              >
                <LogOut size={16} />
                <span>Sign out</span>
              </button>
            </nav>
          )}
        </div>

        <main className="ws-main">{children}</main>
      </div>
    </div>
  );
}
