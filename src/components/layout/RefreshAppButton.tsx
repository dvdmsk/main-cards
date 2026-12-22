import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

async function waitForInstallation(registration: ServiceWorkerRegistration) {
  const worker = registration.installing;
  if (!worker || worker.state === 'installed' || worker.state === 'redundant') return;
  await new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      worker.removeEventListener('statechange', check);
      resolve();
    };
    const check = () => {
      if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') finish();
    };
    const timer = setTimeout(finish, 15000);
    worker.addEventListener('statechange', check);
    check();
  });
}

export function RefreshAppButton({ disabled = false, menuItem = false }: { disabled?: boolean; menuItem?: boolean }) {
  const [busy, setBusy] = useState(false);

  async function refresh() {
    if (busy) return;
    setBusy(true);
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/');
        if (registration) {
          await registration.update();
          await waitForInstallation(registration);
          const waiting = registration.waiting;
          if (waiting) {
            await new Promise<void>(resolve => {
              const finish = () => {
                clearTimeout(timer);
                navigator.serviceWorker.removeEventListener('controllerchange', finish);
                resolve();
              };
              const timer = setTimeout(finish, 5000);
              navigator.serviceWorker.addEventListener('controllerchange', finish);
              waiting.postMessage({ type: 'SKIP_WAITING' });
            });
          }
        }
      }
    } catch {
      // A failed update check must still allow a fresh navigation.
    }
    const url = new URL(window.location.href);
    url.searchParams.set('_refresh', String(Date.now()));
    window.location.replace(url.toString());
  }

  return (
    <button type="button" disabled={disabled || busy} onClick={() => void refresh()}
      className={menuItem
        ? "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-[#39545a] disabled:opacity-60"
        : "mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white disabled:opacity-60"}>
      <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
      {busy ? 'Оновлення…' : 'Оновити версію застосунку'}
    </button>
  );
}
