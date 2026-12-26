import { useEffect, useRef, useState } from 'react';
import { RefreshAppButton } from './RefreshAppButton';
import { InstallAppHelp } from './InstallAppHelp';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import {
  Bell,
  BarChart3,
  ClipboardPaste,
  Download,
  GitFork,
  LogOut,
  PanelLeft,
  Search,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { StatsScope, TaskStats } from '../../types/card';
import { TaskProgressBar } from '../ui/TaskProgressBar';

interface TopBarProps {
  stats: TaskStats;
  statsScope: StatsScope;
  onToggleStatsScope: () => void;
  hasSelectedCard: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onToggleSidebar: () => void;
  onOpenPaste: () => void;
  onHome: () => void;
  onEnableNotifications: () => void;
  onOpenAnalytics: () => void;
  user: User | null;
  isFirebaseConfigured: boolean;
  onSignIn: () => void;
  onLogout: () => void;
}

export function TopBar({
  stats,
  statsScope,
  onToggleStatsScope,
  hasSelectedCard,
  searchQuery,
  onSearchChange,
  onToggleSidebar,
  onOpenPaste,
  onHome,
  onEnableNotifications,
  onOpenAnalytics,
  user,
  isFirebaseConfigured,
  onSignIn,
  onLogout,
}: TopBarProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const pwaInstall = usePwaInstall();
  const accountRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!accountOpen) return;
    const close = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);
  return (
    <header className="glass-chrome z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 md:px-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-[#39545a] hover:bg-[#263940] hover:text-slate-100 md:inline-flex"
          title="Показати / приховати сайдбар"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <button type="button" onClick={onHome} aria-label="MindCards — до нотаток"
          className="brand-home flex items-center gap-2 rounded-lg text-left">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 ring-1 ring-indigo-500/35">
            <GitFork className="h-4 w-4 text-indigo-400" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100">MindCards</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleStatsScope}
        disabled={!hasSelectedCard && statsScope === 'all'}
        title={
          hasSelectedCard
            ? 'Натисни, щоб перемкнути: усе дерево / поточна гілка'
            : 'Обери нотатку, щоб бачити статистику гілки'
        }
        className="hidden items-center gap-3 rounded-full border border-[#39545a] bg-[#263940] px-3.5 py-1.5 text-xs transition hover:border-indigo-500/40 sm:flex"
      >
        <span className="font-medium text-slate-300">
          {statsScope === 'branch' && hasSelectedCard ? 'Гілка' : 'Задачі'}:{' '}
          <span className="font-semibold text-white">
            {stats.completed}/{stats.total}
          </span>
        </span>
        <TaskProgressBar percent={stats.percent} className="h-1.5 w-24" />
        <span className="stats-percent font-semibold text-emerald-400">{stats.percent}%</span>
      </button>

      <div className="flex items-center gap-2">
        <div className="relative hidden lg:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Пошук..."
            className="h-8 w-44 rounded-lg border border-[#39545a] bg-[#263940] pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:w-56 focus:border-indigo-500/60"
          />
        </div>

        <button
          type="button"
          onClick={onOpenPaste}
          aria-label="Вставити з буфера"
          title="Вставити з буфера"
          className="accent-button inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98]"
        >
          <ClipboardPaste className="h-4 w-4" />
          <span>Вставити</span>
        </button>

        {isFirebaseConfigured ? (
          user ? (
            <div className="flex items-center gap-1.5">
              <div ref={accountRef} className="relative">
                <button type="button" aria-label="Меню акаунта" aria-expanded={accountOpen}
                  onClick={() => setAccountOpen(open => !open)}
                  className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-[#4b636d] bg-[#263940] text-slate-300 hover:border-indigo-400">
                  {user.photoURL
                    ? <img src={user.photoURL} alt="" className="h-full w-full object-cover" />
                    : <UserIcon className="h-4 w-4" />}
                </button>
                {accountOpen && (
                  <div className="animate-dropdown-in absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-[#4b636d] bg-[#263940] p-1.5 shadow-xl">
                    <button type="button" onClick={() => { setAccountOpen(false); onEnableNotifications(); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-[#39545a]">
                      <Bell className="h-4 w-4" /> Увімкнути сповіщення
                    </button>
                    <button type="button" onClick={() => { setAccountOpen(false); onOpenAnalytics(); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-[#39545a]">
                      <BarChart3 className="h-4 w-4" /> Статистика задач
                    </button>
                    <RefreshAppButton menuItem />
                    {pwaInstall.showInstall && (
                      <button type="button" onClick={() => { setAccountOpen(false); void pwaInstall.install(); }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-[#39545a]">
                        <Download className="h-3.5 w-3.5" /> Встановити MindCards
                      </button>
                    )}
                    <button type="button" onClick={() => { setAccountOpen(false); onLogout(); }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-300 hover:bg-[#39545a]">
                      <LogOut className="h-4 w-4" /> Вийти з акаунта
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#39545a] bg-[#263940] px-2.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:text-white"
            >
              Google
            </button>
          )
        ) : (
          <span
            title="Локальний демо-режим (Firebase .env не підключено)"
            className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 sm:inline-flex"
          >
            Локально
          </span>
        )}
      </div>
      <InstallAppHelp open={pwaInstall.helpOpen} onClose={pwaInstall.closeHelp} isAppleMobile={pwaInstall.isAppleMobile} />
    </header>
  );
}
