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
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    let unsub: (() => void) | undefined;
    let cancelled = false;

    const init = async () => {
      try {
        await setPersistence(auth!, browserLocalPersistence);
      } catch {
        // Ignore persistence fallback errors
      }

      try {
        await getRedirectResult(auth!);
      } catch (err) {
        if (!cancelled && err instanceof Error) {
          setAuthError(err.message);
        }
      }

      if (cancelled) return;
      unsub = onAuthStateChanged(auth!, (firebaseUser) => {
        setUser(firebaseUser);
        setLoading(false);
      });
    };

    void init();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !googleProvider) {
      setAuthError('Firebase ще не налаштований (.env). Працюєте в локальному режимі.');
      return;
    }
    try {
      setAuthError(null);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Браузер заблокував вікно входу Google. Дозволь спливаючі вікна для цього сайту в адресному рядку й натисни ще раз.',
        );
        return;
      }
      if (code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      setAuthError(
        err instanceof Error ? err.message : 'Не вдалося увійти через Google.',
      );
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
  }, []);

  return {
    user,
    loading,
    authError,
    isFirebaseConfigured,
    signInWithGoogle,
    logout,
  };
}
