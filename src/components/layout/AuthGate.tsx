import { GitFork } from 'lucide-react';
import { RefreshAppButton } from './RefreshAppButton';

interface AuthGateProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, signingIn, error }: AuthGateProps) {
  return (
    <div
      className="app-aurora relative flex h-full min-h-screen items-center justify-center overflow-hidden p-4"
      style={{ '--workspace-color': '#14a890', '--ui-accent': '#14a890' } as React.CSSProperties}
    >
      <div className="aurora-detail pointer-events-none fixed inset-0" aria-hidden="true" />
      <div
        className="relative z-10 w-full max-w-sm rounded-2xl border p-7 text-center shadow-2xl"
        style={{
          background:
            'linear-gradient(145deg, color-mix(in srgb, #14a890 22%, rgba(11, 20, 26, 0.88)) 0%, rgba(10, 18, 24, 0.92) 55%, color-mix(in srgb, #14a890 14%, rgba(12, 16, 28, 0.92)) 100%)',
          borderColor: 'color-mix(in srgb, #14a890 48%, rgba(255, 255, 255, 0.16))',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 24px 60px rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ring-1"
          style={{
            background: 'color-mix(in srgb, #14a890 22%, transparent)',
            borderColor: 'color-mix(in srgb, #14a890 48%, transparent)',
          }}
        >
          <GitFork className="h-6 w-6 text-teal-300" />
        </div>
        <h1 className="text-xl font-semibold text-white">MindCards</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Зберігай відповіді AI-чатів зі збереженою розміткою, зв’язуй їх у
          деревоподібний граф та відстежуй прогрес задач між усіма пристроями.
        </p>

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500 disabled:cursor-wait disabled:opacity-70"
        >
          {signingIn ? 'Вхід через Google…' : 'Увійти через Google'}
        </button>

        <RefreshAppButton disabled={signingIn} />

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-300"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
