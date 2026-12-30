import { useCallback, useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { unregisterPush } from '../lib/reminders';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';

const redirectKey = 'mindcards:google-redirect';

function consumeRedirectFlag() {
  try {
    const pending = sessionStorage.getItem(redirectKey);
    sessionStorage.removeItem(redirectKey);
    return pending;
  } catch {
    // Storage may be disabled even when popup login is available.
    return null;
  }
}

function authMessage(error: unknown) {
  if (error instanceof Error && /window\.open is not a function/i.test(error.message)) {
    return 'У цьому вікні браузер блокує спливаючі вікна входу Google. Відкрий сайт у звичайному браузері (Chrome, Safari, Firefox) і спробуй ще раз.';
  }
  if (error instanceof Error && /missing initial state/i.test(error.message)) {
    return 'Не вдалося відновити сесію входу Google. Онови застосунок і спробуй увійти у звичайній вкладці браузера.';
  }
  if (error instanceof Error && error.name !== 'SecurityError') return error.message;
  return 'Не вдалося увійти через Google. Перевір, чи дозволено зберігати дані сайту в браузері.';
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const firebaseAuth = auth;
    let unsub: (() => void) | undefined;
    let cancelled = false;

    const init = async () => {
      try {
        await setPersistence(firebaseAuth, browserLocalPersistence);
      } catch {
        // Ignore persistence fallback errors
      }

      // StrictMode unmounts the first effect. Only consume the redirect once.
      if (cancelled) return;
      const returning = consumeRedirectFlag();
      try {
        const result = await getRedirectResult(firebaseAuth);
        if (cancelled) return;
        if (returning && !result && !firebaseAuth.currentUser) {
          setAuthError('Вхід не завершено. Відкрий сайт у звичайній вкладці браузера й спробуй ще раз.');
        }
      } catch (err) {
        if (!cancelled) setAuthError(authMessage(err));
      }

      if (cancelled) return;
      unsub = onAuthStateChanged(firebaseAuth, (firebaseUser) => {
        setUser(firebaseUser);
        setLoading(false);
      });
    };

    // The browser can restore the login screen from its back/forward cache.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        consumeRedirectFlag();
        setSigningIn(false);
      }
    };
    window.addEventListener('pageshow', onPageShow);
    void init();

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      cancelled = true;
      unsub?.();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !googleProvider) {
      setAuthError('Firebase ще не налаштований (.env). Працюєте в локальному режимі.');
      return;
    }
    setAuthError(null);
    setSigningIn(true);
    try {
      // Prefer the popup on all origins. Redirects depend on browser session state.
      if (typeof window.open === 'function') {
        try {
          await signInWithPopup(auth, googleProvider);
          return;
        } catch (err) {
          const code = (err as { code?: string })?.code;
          const isNoPopup = err instanceof Error && /window\.open is not a function/i.test(err.message);
          if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
          if (
            !isNoPopup &&
            code !== 'auth/popup-blocked' &&
            code !== 'auth/operation-not-supported-in-this-environment'
          ) throw err;
        }
      }

      // Redirect is available only with working session storage.
      sessionStorage.setItem(redirectKey, '1');
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      consumeRedirectFlag();
      setAuthError(authMessage(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    if (auth.currentUser) await unregisterPush(auth.currentUser.uid).catch(() => undefined);
    await signOut(auth);
  }, []);

  return {
    user,
    loading,
    authError,
    signingIn,
    isFirebaseConfigured,
    signInWithGoogle,
    logout,
  };
}
