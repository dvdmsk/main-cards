import { useEffect } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PwaUpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for new deployments when the user returns to the app on phone/desktop
      const checkUpdate = () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => undefined);
        }
      };
      document.addEventListener('visibilitychange', checkUpdate);
      // Also check periodically every 30 minutes
      setInterval(() => {
        registration.update().catch(() => undefined);
      }, 30 * 60 * 1000);
    },
  });

  useEffect(() => {
    // Allow closing with Escape if desired
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && needRefresh) setNeedRefresh(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [needRefresh, setNeedRefresh]);

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-indigo-500/40 bg-[#161b26] px-4 py-3 text-xs text-slate-100 shadow-2xl">
      <div className="min-w-0">
        <p className="font-semibold text-white">Доступне оновлення</p>
        <p className="text-[11px] text-slate-400">
          Нова версія MindCards готова до запуску.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateServiceWorker(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Оновити
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-[#1f2635] hover:text-white"
          title="Пізніше"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
