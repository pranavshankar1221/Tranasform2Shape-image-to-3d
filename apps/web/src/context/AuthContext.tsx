import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  formatFirebaseAuthError,
  googleProvider,
  isFirebaseConfigured,
} from '../lib/firebase';

const DEFAULT_TIMEOUT_MINUTES = 30;
const parsedTimeout = Number(import.meta.env.VITE_AUTH_SESSION_TIMEOUT_MINUTES);
const SESSION_TIMEOUT_MS =
  (Number.isFinite(parsedTimeout) && parsedTimeout >= 5 ? parsedTimeout : DEFAULT_TIMEOUT_MINUTES) *
  60 *
  1000;
const WARNING_WINDOW_MS = Math.min(2 * 60 * 1000, Math.floor(SESSION_TIMEOUT_MS * 0.25));
const ACTIVITY_KEY = 't2s.lastActivityAt';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  sessionNotice: string;
  idleWarningSeconds: number | null;
  sessionTimeoutMinutes: number;
  clearSessionNotice: () => void;
  extendSession: () => Promise<void>;
  signInWithEmail: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: (reason?: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [sessionNotice, setSessionNotice] = useState<string>('');
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const recordActivity = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    try {
      localStorage.setItem(ACTIVITY_KEY, String(now));
    } catch {
      // ignore storage errors
    }
    setIdleWarningSeconds((prev) => (prev !== null ? null : prev));
  }, []);

  const signOutUser = useCallback(async (reason?: string) => {
    setIdleWarningSeconds(null);
    if (reason) setSessionNotice(reason);
    try {
      localStorage.removeItem(ACTIVITY_KEY);
    } catch {
      // ignore
    }
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
  }, []);

  // Listen to real Firebase auth state & redirect result
  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    let unsubscribed = false;

    void getRedirectResult(auth).catch((err) => {
      if (!unsubscribed) setSessionNotice(formatFirebaseAuthError(err));
    });

    const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => {
      if (unsubscribed) return;
      if (firebaseUser) {
        // Check whether an expired idle timestamp persisted across page reload
        const stored = Number(localStorage.getItem(ACTIVITY_KEY) || '0');
        if (stored > 0 && Date.now() - stored > SESSION_TIMEOUT_MS) {
          void signOutUser('Your session expired due to inactivity. Please sign in again.');
          setLoading(false);
          return;
        }
        recordActivity();
      }
      setUser(firebaseUser);
      setLoading(false);
    });

    return () => {
      unsubscribed = true;
      unsubscribe();
    };
  }, [recordActivity, signOutUser]);

  // Activity listeners + idle timeout + periodic token refresh
  useEffect(() => {
    if (!user || !auth) return;

    const onUserActivity = () => recordActivity();
    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, onUserActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const stored = Number(localStorage.getItem(ACTIVITY_KEY) || String(lastActivityRef.current));
      const elapsed = Date.now() - Math.max(stored, lastActivityRef.current);
      const remaining = SESSION_TIMEOUT_MS - elapsed;

      if (remaining <= 0) {
        void signOutUser('Your session timed out due to inactivity. Please sign in again.');
      } else if (remaining <= WARNING_WINDOW_MS) {
        setIdleWarningSeconds(Math.ceil(remaining / 1000));
      } else {
        setIdleWarningSeconds(null);
      }
    }, 5000);

    // Refresh Firebase ID token proactively every 45 min while active
    const tokenRefreshInterval = window.setInterval(() => {
      if (auth?.currentUser) {
        void auth.currentUser.getIdToken(true).catch(() => {
          void signOutUser('Your authentication session expired. Please sign in again.');
        });
      }
    }, 45 * 60 * 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onUserActivity));
      window.clearInterval(interval);
      window.clearInterval(tokenRefreshInterval);
    };
  }, [user, recordActivity, signOutUser]);

  const extendSession = useCallback(async () => {
    recordActivity();
    if (auth?.currentUser) {
      await auth.currentUser.getIdToken(true);
    }
  }, [recordActivity]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, rememberMe: boolean) => {
      if (!auth) throw new Error('Firebase is not configured.');
      setSessionNotice('');
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      await signInWithEmailAndPassword(auth, email.trim(), password);
      recordActivity();
    },
    [recordActivity]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (!auth) throw new Error('Firebase is not configured.');
      setSessionNotice('');
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      // Best-effort verification email
      void sendEmailVerification(cred.user).catch(() => undefined);
      recordActivity();
    },
    [recordActivity]
  );

  const signInWithGoogle = useCallback(
    async (rememberMe = true) => {
      if (!auth) throw new Error('Firebase is not configured.');
      setSessionNotice('');
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      try {
        await signInWithPopup(auth, googleProvider);
        recordActivity();
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/popup-blocked') {
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        throw err;
      }
    },
    [recordActivity]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth?.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      sessionNotice,
      idleWarningSeconds,
      sessionTimeoutMinutes: Math.round(SESSION_TIMEOUT_MS / 60000),
      clearSessionNotice: () => setSessionNotice(''),
      extendSession,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      signOutUser,
      getIdToken,
    }),
    [
      user,
      loading,
      sessionNotice,
      idleWarningSeconds,
      extendSession,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      signOutUser,
      getIdToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
