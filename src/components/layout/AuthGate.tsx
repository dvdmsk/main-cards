import { GitFork } from 'lucide-react';
import { RefreshAppButton } from './RefreshAppButton';

interface AuthGateProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, signingIn, error }: AuthGateProps) {
  return (
    <div className="flex h-full min-h-screen items-center justify-center bg-[#0d1017] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#262d3d] bg-[#161b26] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 ring-1 ring-indigo-500/40">
          <GitFork className="h-6 w-6 text-indigo-400" />
        </div>
        <h1 className="text-xl font-semibold text-white">MindCards</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Зберігай відповіді AI-чатів зі збереженою розміткою, зв’язуй їх у
          деревоподібний граф та відстежуй прогрес задач між усіма пристроями.
        </p>

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-70"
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
