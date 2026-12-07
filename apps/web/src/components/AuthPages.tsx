import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LoaderCircle, Lock, Mail, ShieldCheck, TriangleAlert, User as UserIcon } from 'lucide-react';
import { BrandLogoMark, SunThemeIcon } from '../assets/figmaAssets';
import { useAuth } from '../context/AuthContext';
import { formatFirebaseAuthError } from '../lib/firebase';
import type { ResolvedTheme } from '../types/workspace';

type AuthPagesProps = {
  mode: 'signin' | 'signup';
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onSwitchMode: (mode: 'signin' | 'signup') => void;
  onBackHome: () => void;
  onAuthSuccess: () => void;
};

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function AuthPages({
  mode,
  theme,
  onToggleTheme,
  onSwitchMode,
  onBackHome,
  onAuthSuccess,
}: AuthPagesProps) {
  const {
    configured,
    sessionNotice,
    sessionTimeoutMinutes,
    clearSessionNotice,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || googleBusy) return;
    setError('');
    setInfoMessage('');
    clearSessionNotice();

    if (!configured) {
      setError(
        'Firebase authentication is not configured yet. Add your Firebase credentials to apps/web/.env.'
      );
      return;
    }

    if (resetMode) {
      if (!email.trim()) {
        setError('Enter your email address to receive a password reset link.');
        return;
      }
      setBusy(true);
      try {
        await sendPasswordReset(email);
        setInfoMessage('Password reset email sent. Check your inbox and return to sign in.');
        setResetMode(false);
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(fullName, email, password);
      } else {
        await signInWithEmail(email, password, rememberMe);
      }
      onAuthSuccess();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (busy || googleBusy) return;
    setError('');
    setInfoMessage('');
    clearSessionNotice();

    if (!configured) {
      setError(
        'Firebase authentication is not configured yet. Add your Firebase credentials to apps/web/.env.'
      );
      return;
    }

    setGoogleBusy(true);
    try {
      await signInWithGoogle(rememberMe);
      onAuthSuccess();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <header className="lp-nav auth-nav">
        <button type="button" className="lp-brand" onClick={onBackHome}>
          <BrandLogoMark variant="landing" />
          <span>
            Transform<span className="lp-brand-accent">2</span>Shape
          </span>
        </button>

        <div className="lp-nav-actions">
          <button type="button" className="lp-theme-btn" onClick={onBackHome}>
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </button>
          <button
            type="button"
            className="lp-theme-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            <SunThemeIcon size={15} />
            <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </header>

      <main className="auth-stage">
        <div className="auth-grid">
          {/* Left Studio Showcase Column */}
          <section className="auth-aside" aria-label="Workspace overview">
            <div className="auth-aside-glow" aria-hidden="true" />
            <img
              src="/images/neon-green-air-force-sneaker.webp"
              alt=""
              className="auth-aside-bg-sneaker"
              aria-hidden="true"
            />
            <div className="auth-aside-content">
              <div className="lp-kicker">
                <span className="t2s-dot t2s-dot-pulse" />
                <span>PROTECTED 3D STUDIO</span>
              </div>
              <h1 className="auth-aside-title">
                {mode === 'signup' ? (
                  <>
                    Start turning ideas into{' '}
                    <span className="lp-hero-title-accent">3D assets.</span>
                  </>
                ) : (
                  <>
                    Welcome back to your{' '}
                    <span className="lp-hero-title-accent">3D studio.</span>
                  </>
                )}
              </h1>
              <p className="auth-aside-copy">
                Sign in with Google or email &amp; password to create models, inspect meshes,
                manage private projects, and export GLB, OBJ, or print-ready STL files.
              </p>

              <div className="auth-feature-list">
                <div className="auth-feature-item">
                  <ShieldCheck size={16} />
                  <span>Firebase-protected workspace &amp; isolated project history</span>
                </div>
                <div className="auth-feature-item">
                  <Lock size={16} />
                  <span>Automatic {sessionTimeoutMinutes}-minute inactivity timeout protection</span>
                </div>
              </div>
            </div>
          </section>

          {/* Right Form Card */}
          <section className="auth-card" aria-label={mode === 'signup' ? 'Sign up' : 'Sign in'}>
            <div className="auth-card-head">
              <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  className={`auth-tab ${mode === 'signin' ? 'is-active' : ''}`}
                  onClick={() => {
                    setResetMode(false);
                    setError('');
                    setInfoMessage('');
                    onSwitchMode('signin');
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={`auth-tab ${mode === 'signup' ? 'is-active' : ''}`}
                  onClick={() => {
                    setResetMode(false);
                    setError('');
                    setInfoMessage('');
                    onSwitchMode('signup');
                  }}
                >
                  Sign Up
                </button>
              </div>

              <h2 className="auth-card-title">
                {resetMode
                  ? 'Reset your password'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Sign in to continue'}
              </h2>
              <p className="auth-card-sub">
                {resetMode
                  ? 'We will email you a secure Firebase password reset link.'
                  : mode === 'signup'
                    ? 'Choose Google or email & password to register your workspace.'
                    : 'Access your saved 3D models, inspector, and exports.'}
              </p>
            </div>

            {!configured && (
              <div className="auth-alert auth-alert-warn" role="status">
                <TriangleAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Firebase keys are currently placeholders in <code>apps/web/.env</code>. Add your
                  real Firebase Web App config to enable live sign-in and sign-up.
                </span>
              </div>
            )}

            {sessionNotice && (
              <div className="auth-alert auth-alert-warn" role="status">
                <TriangleAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{sessionNotice}</span>
              </div>
            )}

            {infoMessage && (
              <div className="auth-alert auth-alert-success" role="status">
                <span>✓ {infoMessage}</span>
              </div>
            )}

            {error && (
              <div className="auth-alert auth-alert-error" role="alert">
                <TriangleAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            {!resetMode && (
              <>
                <button
                  type="button"
                  className="auth-google-btn"
                  onClick={() => void handleGoogle()}
                  disabled={busy || googleBusy}
                >
                  {googleBusy ? (
                    <LoaderCircle size={16} className="t2s-spin" />
                  ) : (
                    <GoogleMark />
                  )}
                  <span>
                    {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
                  </span>
                </button>

                <div className="auth-divider">
                  <span>or continue with email</span>
                </div>
              </>
            )}

            <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
              {mode === 'signup' && !resetMode && (
                <label className="auth-field">
                  <span>Full name</span>
                  <div className="auth-input-wrap">
                    <UserIcon size={15} className="auth-input-icon" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                </label>
              )}

              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input-wrap">
                  <Mail size={15} className="auth-input-icon" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </label>

              {!resetMode && (
                <div className={mode === 'signup' ? 'auth-password-pair' : ''}>
                  <label className="auth-field">
                    <div className="auth-field-row">
                      <span>Password</span>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          className="auth-link-btn"
                          onClick={() => {
                            setResetMode(true);
                            setError('');
                            setInfoMessage('');
                          }}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="auth-input-wrap">
                      <Lock size={15} className="auth-input-icon" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={mode === 'signup' ? 8 : 6}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        placeholder={mode === 'signup' ? 'Min 8 characters' : 'Enter your password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </label>

                  {mode === 'signup' && (
                    <label className="auth-field">
                      <span>Confirm password</span>
                      <div className="auth-input-wrap">
                        <Lock size={15} className="auth-input-icon" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                      </div>
                    </label>
                  )}
                </div>
              )}

              {mode === 'signin' && !resetMode && (
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Keep me signed in on this device (subject to inactivity timeout)</span>
                </label>
              )}

              <button type="submit" className="auth-submit-btn" disabled={busy || googleBusy}>
                {busy ? (
                  <>
                    <LoaderCircle size={16} className="t2s-spin" />
                    <span>
                      {resetMode
                        ? 'Sending link…'
                        : mode === 'signup'
                          ? 'Creating account…'
                          : 'Signing in…'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {resetMode
                        ? 'Send reset link'
                        : mode === 'signup'
                          ? 'Create account'
                          : 'Sign in'}
                    </span>
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>

              {resetMode && (
                <button
                  type="button"
                  className="auth-link-btn"
                  style={{ alignSelf: 'center' }}
                  onClick={() => setResetMode(false)}
                >
                  Back to Sign In
                </button>
              )}
            </form>

            <p className="auth-footer-switch">
              {mode === 'signup' ? (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => {
                      setResetMode(false);
                      setError('');
                      onSwitchMode('signin');
                    }}
                  >
                    Sign in
                  </button>
                </>
              ) : (
                <>
                  New to Transform2Shape?{' '}
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => {
                      setResetMode(false);
                      setError('');
                      onSwitchMode('signup');
                    }}
                  >
                    Create an account
                  </button>
                </>
              )}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
