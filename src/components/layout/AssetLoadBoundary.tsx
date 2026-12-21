import { Component, type ReactNode } from 'react';

export class AssetLoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-300">
        <p>Не вдалося завантажити полотно. Спробуй оновити застосунок.</p>
        <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-white"
          onClick={() => void this.reload()}>Оновити</button>
      </div>
    );
  }

  private async reload() {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration?.waiting) {
        await new Promise<void>(resolve => {
          const finish = () => {
            clearTimeout(timeout);
            navigator.serviceWorker.removeEventListener('controllerchange', finish);
            resolve();
          };
          const timeout = setTimeout(finish, 3000);
          navigator.serviceWorker.addEventListener('controllerchange', finish);
          registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
        });
      }
    } finally {
      window.location.reload();
    }
  }
}
