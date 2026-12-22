import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Clipboard } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { registerPush, unlockReminderSound } from '../../lib/reminders';

const CHECK_INTERVAL = 60_000;
const MIN_CHECK_GAP = 15_000;

export function PwaUpdateBanner() {
  const [available, setAvailable] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState('');
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const applyingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext ||
        (import.meta.env.DEV && import.meta.env.VITE_PWA_DEV !== 'true')) return;
    let disposed = false;
    let lastCheck = 0;
    let checking = false;
    let hadController = Boolean(navigator.serviceWorker.controller);
    let registration: ServiceWorkerRegistration | null = null;
    const watched = new Set<ServiceWorker>();
    const onStateChange = () => {
      if (!disposed && registration?.waiting && navigator.serviceWorker.controller) setAvailable(true);
    };
    const watch = () => {
      if (!registration) return;
      if (registration.waiting && navigator.serviceWorker.controller) setAvailable(true);
      const worker = registration.installing;
      if (worker && !watched.has(worker)) {
        watched.add(worker);
        worker.addEventListener('statechange', onStateChange);
      }
    };
    const check = () => {
      if (!registration || disposed || checking || !navigator.onLine ||
          document.visibilityState !== 'visible' || Date.now() - lastCheck < MIN_CHECK_GAP) return;
      lastCheck = Date.now();
      checking = true;
      void registration.update().catch(() => undefined).finally(() => {
        checking = false;
        watch();
      });
    };
    const onControllerChange = () => {
      if (!hadController) { hadController = true; return; }
      if (applyingRef.current) {
        window.location.reload();
      } else {
        // Another tab activated an update. Keep this tab's work intact until its user reloads.
        setAvailable(true);
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    const workerUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    void navigator.serviceWorker.register(workerUrl, { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        if (disposed) return;
        registration = reg;
        registrationRef.current = reg;
        reg.addEventListener('updatefound', watch);
        watch();
        check();
      }).catch((error: unknown) => console.warn('Service worker registration failed', error));
    const interval = window.setInterval(check, CHECK_INTERVAL);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      registration?.removeEventListener('updatefound', watch);
      watched.forEach(worker => worker.removeEventListener('statechange', onStateChange));
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const update = async () => {
    if (applyingRef.current) return;
    applyingRef.current = true;
    setApplying(true);
    setMessage('');
    unlockReminderSound();
    // Permission requests need a direct user gesture. Never prompt again when denied.
    if (auth?.currentUser && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* Browser may disallow prompts */ }
    }
    if ('Notification' in window && Notification.permission === 'granted' && auth?.currentUser) {
      try { await registerPush(auth.currentUser.uid); }
      catch { setMessage('Сповіщення не вдалося підключити. Спробуй через дзвіночок.'); }
    }
    const waiting = registrationRef.current?.waiting;
    if (!waiting) { window.location.reload(); return; }
    waiting.postMessage({ type: 'SKIP_WAITING' });
    timerRef.current = setTimeout(() => {
      applyingRef.current = false;
      setApplying(false);
      setMessage('Оновлення ще готується. Спробуй повторити.');
    }, 15000);
  };

  const enableClipboard = async () => {
    try {
      if (!navigator.clipboard?.readText) throw new Error('Unavailable');
      // The browser requires a gesture and may show the clipboard contents permission dialog.
      // Discard the result immediately.
      await navigator.clipboard.readText();
      setMessage('Доступ до буфера перевірено.');
    } catch {
      setMessage('Доступ до буфера недоступний. Використай звичайну команду вставлення.');
    }
  };

  if (!available) return null;
  return (
    <div role="status" className="animate-toast-in fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-indigo-500/40 bg-[#161b26] px-4 py-3 text-xs text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-white">Доступне оновлення</p>
          <p className="text-slate-400">Нова версія готова до запуску.</p>
        </div>
        <button type="button" disabled={applying} onClick={() => void update()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60">
          <RefreshCw className="h-4 w-4" /> {applying ? 'Оновлення…' : 'Оновити'}
        </button>
      </div>
      {typeof navigator.clipboard?.readText === 'function' && (
        <button type="button" onClick={() => void enableClipboard()} className="mt-2 inline-flex items-center gap-1 text-slate-400 hover:text-white">
          <Clipboard className="h-3.5 w-3.5" /> Дозволити доступ до буфера
        </button>
      )}
      {message && <p className="mt-2 text-slate-300">{message}</p>}
    </div>
  );
}
