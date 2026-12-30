import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Loader2,
  Play,
  Upload,
  X,
} from 'lucide-react';
import type { StandaloneTask } from '../../hooks/useStandaloneTasks';
import { useSwipeTabs } from '../../hooks/useSwipeTabs';
import type { CardItem, Workspace } from '../../types/card';
import {
  COMMAND_SCHEMA_DOCS,
  describeCommand,
  executeWorkspaceCommands,
  exportWorkspaceSnapshot,
  parseWorkspaceInput,
  restoreWorkspaceBackup,
  type CommandExecutorDeps,
} from '../../lib/workspaceCommands';
import { Modal } from '../ui/Modal';

type Tab = 'schema' | 'export' | 'import';

interface ApiCommandsModalProps {
  workspace: { id: string; name: string; appearance?: Workspace['appearance'] };
  cards: CardItem[];
  tasks: StandaloneTask[];
  executorDeps: CommandExecutorDeps;
  onClose: () => void;
  onToast: (message: string) => void;
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ApiCommandsModal({
  workspace,
  cards,
  tasks,
  executorDeps,
  onClose,
  onToast,
}: ApiCommandsModalProps) {
  const [tab, setTab] = useState<Tab>('schema');
  const apiSwipeTabs = useSwipeTabs<Tab>({
    items: ['schema', 'export', 'import'],
    active: tab,
    onChange: (next) => { setTab(next); setResultMsg(null); },
  });
  const [includeImages, setIncludeImages] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [rawInput, setRawInput] = useState('');
  const [applying, setApplying] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const noteTasksCount = useMemo(
    () => cards.reduce((sum, card) => sum + card.todos.length, 0),
    [cards],
  );

  const exportJson = useMemo(() => {
    const snapshot = exportWorkspaceSnapshot(workspace, cards, tasks, { includeImages });
    return JSON.stringify(snapshot, null, 2);
  }, [workspace, cards, tasks, includeImages]);

  const aiBundle = useMemo(() => {
    const light = exportWorkspaceSnapshot(workspace, cards, tasks, { includeImages: false });
    return `${COMMAND_SCHEMA_DOCS}\n\n---\n\n## Поточні дані воркспейсу «${workspace.name}»\n\`\`\`json\n${JSON.stringify(light, null, 2)}\n\`\`\`\n\n## Моє завдання:\n(напиши тут, що потрібно проаналізувати або змінити)\n`;
  }, [workspace, cards, tasks]);

  const parsed = useMemo(() => {
    if (!rawInput.trim()) return null;
    return parseWorkspaceInput(rawInput);
  }, [rawInput]);

  const copyText = async (key: string, value: string, toast: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      onToast(toast);
      setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onToast('Не вдалося скопіювати. Спробуй завантажити файлом.');
    }
  };

  const applyImport = async () => {
    if (!parsed || parsed.kind === 'error' || applying) return;
    setApplying(true);
    setResultMsg(null);
    try {
      if (parsed.kind === 'commands') {
        const res = await executeWorkspaceCommands(parsed.commands, executorDeps);
        if (res.errors.length) {
          setResultMsg({
            ok: false,
            text: `Виконано: ${res.applied}. Помилок: ${res.errors.length} (${res.errors.slice(0, 3).join('; ')})`,
          });
        } else {
          setResultMsg({ ok: true, text: `Успішно виконано команд: ${res.applied}` });
          onToast(`Виконано команд: ${res.applied}`);
          setRawInput('');
        }
      } else {
        const res = await restoreWorkspaceBackup(parsed.backup, executorDeps);
        setResultMsg({
          ok: true,
          text: `Бекап відновлено: нотаток — ${res.notes}, самостійних задач — ${res.tasks}.`,
        });
        onToast('Бекап відновлено');
        setRawInput('');
      }
    } catch (err) {
      setResultMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Не вдалося застосувати зміни.',
      });
    } finally {
      setApplying(false);
    }
  };

  return (
    <Modal
      onClose={() => { if (!applying) onClose(); }}
      ariaLabel="API-команди та бекап"
      zIndexClass="z-[110]"
      panelClassName="h-[82dvh] max-h-[680px] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#324a52] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-teal-300" />
          <h2 className="text-base font-semibold text-white">API-команди та бекап</h2>
        </div>
        <button
          type="button"
          aria-label="Закрити"
          disabled={applying}
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex min-h-0 flex-1 flex-col px-5 pb-5 pt-4">
        <div role="tablist" aria-label="Розділи API" className="folder-tabs shrink-0">
          {([
            ['schema', 'Команди для AI', 'Команди'],
            ['export', 'Експорт / Бекап', 'Бекап'],
            ['import', 'Імпорт / Застосувати', 'Імпорт'],
          ] as const).map(([value, fullLabel, shortLabel]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => { setTab(value); setResultMsg(null); }}
              className="folder-tab"
            >
              <span className="hidden sm:inline">{fullLabel}</span>
              <span className="sm:hidden">{shortLabel}</span>
            </button>
          ))}
        </div>

        <div className="folder-tab-panel flex min-h-0 flex-1 flex-col overflow-hidden !p-0" {...apiSwipeTabs}>
          <div className="scroll-fade-y min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-8">
            {tab === 'schema' && (
              <>
                <p className="text-xs leading-relaxed text-slate-300">
                  Довідка усіх підтримуваних команд для пакетного редагування та відновлення через вкладку <strong>«Імпорт / Застосувати»</strong>.
                </p>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-[#324a52] bg-[#0f1a20]/80 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
                  {COMMAND_SCHEMA_DOCS}
                </pre>
              </>
            )}

            {tab === 'export' && (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="rounded-lg bg-white/5 px-2.5 py-1">Простір: <strong>{workspace.name}</strong></span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1">Нотаток: <strong>{cards.length}</strong></span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1">Задач у нотатках: <strong>{noteTasksCount}</strong></span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1">Самостійних: <strong>{tasks.length}</strong></span>
                </div>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={includeImages}
                  onClick={() => setIncludeImages((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-2.5 text-left text-xs text-slate-200 transition-colors hover:text-white"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                      includeImages
                        ? 'border-teal-300 bg-teal-500/80 text-white shadow-[0_0_10px_rgba(20,184,166,0.45)]'
                        : 'border-[#4b636d] bg-white/5 hover:border-teal-400/60'
                    }`}
                  >
                    {includeImages && <Check className="task-check-complete h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                  <span>Включити зображення (base64) у файл бекапу</span>
                </button>

                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const slug = workspace.name.replace(/[^\wа-яіїєґ-]+/gi, '_').slice(0, 40) || 'workspace';
                        const date = new Date().toISOString().slice(0, 10);
                        downloadText(`mindcards-ai-${slug}-${date}.md`, aiBundle, 'text/markdown;charset=utf-8');
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white hover:bg-teal-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Завантажити все для AI (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('bundle', aiBundle, 'Пакет для AI скопійовано')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#4b636d] px-3 text-xs text-slate-200 hover:text-white"
                    >
                      {copied === 'bundle' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied === 'bundle' ? 'Скопійовано' : 'Копіювати'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const slug = workspace.name.replace(/[^\wа-яіїєґ-]+/gi, '_').slice(0, 40) || 'workspace';
                        const date = new Date().toISOString().slice(0, 10);
                        downloadText(`mindcards-${slug}-${date}.json`, exportJson, 'application/json;charset=utf-8');
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#4b636d] px-3.5 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Завантажити дані / бекап (.json)
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('export', exportJson, 'JSON простору скопійовано')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#4b636d] px-3 text-xs text-slate-200 hover:text-white"
                    >
                      {copied === 'export' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied === 'export' ? 'Скопійовано' : 'Копіювати'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadText('mindcards-commands-schema.md', COMMAND_SCHEMA_DOCS, 'text/markdown;charset=utf-8')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#4b636d] px-3.5 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Завантажити схему (.md)
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  Розмір файлу бекапу: {(new Blob([exportJson]).size / 1024).toFixed(1)} КБ
                </p>
              </>
            )}

            {tab === 'import' && (
              <div
                onDragOver={(e) => {
                  if (Array.from(e.dataTransfer.types).includes('Files')) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    if (!draggingFile) setDraggingFile(true);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDraggingFile(false);
                }}
                onDrop={(e) => {
                  const file = e.dataTransfer.files?.[0];
                  if (!file) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDraggingFile(false);
                  setReadingFile(true);
                  void file.text()
                    .then((text) => {
                      setRawInput(text);
                      setResultMsg(null);
                    })
                    .finally(() => setReadingFile(false));
                }}
                className={`space-y-3 rounded-xl transition-colors ${draggingFile ? 'drop-zone-active p-2' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-300">
                    {draggingFile
                      ? 'Відпусти файл .json / .md / .txt, щоб імпортувати…'
                      : 'Встав JSON-пакет команд від AI, вибери або перетягни файл (.json, .md, .txt).'}
                  </p>
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#4b636d] px-2.5 text-xs text-slate-200 hover:text-white">
                    <Upload className="h-3.5 w-3.5" />
                    Вибрати файл
                    <input
                      type="file"
                      accept="application/json,text/plain,text/markdown,text/*,application/octet-stream,.json,.md,.txt"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setReadingFile(true);
                        void file.text()
                          .then((text) => {
                            setRawInput(text);
                            setResultMsg(null);
                          })
                          .finally(() => setReadingFile(false));
                      }}
                    />
                  </label>
                </div>

                <textarea
                  rows={6}
                  value={rawInput}
                  onChange={(e) => { setRawInput(e.target.value); setResultMsg(null); }}
                  placeholder='{"format": "mindcards-commands", "version": 1, "commands": [...]}'
                  className="w-full resize-y rounded-xl border border-[#324a52] bg-[#0f1a20]/80 p-3 font-mono text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:border-teal-400/60"
                />

                {readingFile && (
                  <p role="status" className="inline-flex items-center gap-2 text-xs text-teal-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Зчитування файлу…
                  </p>
                )}

                {parsed?.kind === 'error' && (
                  <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                    {parsed.error}
                  </p>
                )}

                {parsed && parsed.kind !== 'error' && (
                  <div className="space-y-2 rounded-xl border border-[#324a52] bg-[#162328]/70 p-3">
                    {parsed.warnings.map((w, i) => (
                      <p key={i} className="flex items-start gap-1.5 text-xs text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{w}</span>
                      </p>
                    ))}
                    {parsed.kind === 'commands' ? (
                      <>
                        <p className="text-xs font-semibold text-teal-200">
                          Прев’ю команд ({parsed.commands.length}):
                        </p>
                        <ul className="max-h-40 space-y-1 overflow-y-auto pr-1 text-xs">
                          {parsed.commands.map((cmd, idx) => {
                            const info = describeCommand(cmd, cards, tasks);
                            return (
                              <li
                                key={idx}
                                className={`rounded-md px-2 py-1 ${
                                  info.tone === 'delete'
                                    ? 'bg-rose-500/15 text-rose-200'
                                    : info.tone === 'add'
                                      ? 'bg-emerald-500/15 text-emerald-200'
                                      : 'bg-sky-500/15 text-sky-200'
                                }`}
                              >
                                {idx + 1}. {info.label}
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    ) : (
                      (() => {
                        const todoCount = parsed.backup.cards.reduce((sum, c) => sum + (c.todos?.length ?? 0), 0);
                        const standaloneCount = parsed.backup.tasks.length;
                        return (
                          <div className="space-y-1 text-xs text-slate-200">
                            <p className="flex items-center gap-1.5 font-semibold text-amber-200">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Повне відновлення бекапу (замінить поточний простір «{workspace.name}»)
                            </p>
                            <p>Нотаток: <strong>{parsed.backup.cards.length}</strong></p>
                            <p>Задач у нотатках: <strong>{todoCount}</strong> · Самостійних: <strong>{standaloneCount}</strong> · Усього задач: <strong>{todoCount + standaloneCount}</strong></p>
                          </div>
                        );
                      })()
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={applying || readingFile}
                        onClick={() => void applyImport()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-60"
                      >
                        {applying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                        {applying
                          ? 'Застосування…'
                          : parsed.kind === 'backup'
                            ? 'Відновити бекап'
                            : `Застосувати (${parsed.commands.length})`}
                      </button>
                    </div>
                  </div>
                )}

                {resultMsg && (
                  <p
                    role="status"
                    className={`rounded-lg border p-2.5 text-xs ${
                      resultMsg.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    {resultMsg.text}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
