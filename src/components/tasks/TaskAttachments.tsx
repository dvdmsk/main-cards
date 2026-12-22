import { useEffect, useState } from 'react';
import { Download, FileText, Paperclip, Trash2 } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { addTaskAttachment, attachmentBlob, loadAttachmentContent, MAX_ATTACHMENT_TEXT, readAttachmentFile, removeTaskAttachment,
  subscribeTaskAttachments, type TaskAttachment } from '../../lib/taskAttachments';

export function TaskAttachments({ workspaceId, taskKey }: { workspaceId: string; taskKey: string }) {
  const [items, setItems] = useState<TaskAttachment[]>([]);
  const [text, setText] = useState('');
  const [addingText, setAddingText] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  useEffect(() => {
    setItems([]);
    setError('');
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const connect = () => {
      if (cancelled) return;
      unsubscribe = subscribeTaskAttachments(workspaceId, taskKey, items => {
        if (!cancelled) { setItems(items); setError(''); }
      }, cause => {
        if (cancelled) return;
        const code = typeof cause === 'object' && cause !== null && 'code' in cause ? String(cause.code) : 'unknown';
        if ((code === 'permission-denied' || code === 'unauthenticated' || code === 'unavailable') && attempts < 2) {
          const delay = ++attempts * 1500;
          timer = setTimeout(() => {
            unsubscribe?.();
            const refresh = code === 'unavailable' ? Promise.resolve() : auth?.currentUser?.getIdToken(true).catch(() => undefined);
            void Promise.resolve(refresh).then(connect);
          }, delay);
          return;
        }
        console.error('Task attachments subscription failed:', cause);
        setError('Не вдалося завантажити вкладення (' + code + ').');
      });
    };
    connect();
    return () => { cancelled = true; clearTimeout(timer); unsubscribe?.(); };
  }, [workspaceId, taskKey, retry]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Не вдалося змінити вкладення.'); }
    finally { setBusy(false); }
  }

  async function download(item: TaskAttachment) {
    try {
      const blob = item.kind === 'text' ? new Blob([item.content], { type: 'text/plain;charset=utf-8' }) : attachmentBlob(await loadAttachmentContent(workspaceId, item));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = item.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError('Не вдалося відкрити файл.'); }
  }

  return <section className="mt-5 border-t border-[#39545a] pt-4">
    <h3 className="mb-3 text-sm font-semibold text-slate-200">Вкладення</h3>
    <div className="space-y-2">
      {items.map(item => <div key={item.id} className="rounded-lg border border-[#39545a] bg-[#1b2b33] p-2">
        {item.kind === 'file' && /^image\/(png|jpeg|webp|gif|avif)$/i.test(item.mime ?? '') &&
          (item.chunkCount && !previews[item.id]
            ? <button type="button" onClick={() => void run(async () => {
                const content = await loadAttachmentContent(workspaceId, item);
                setPreviews(previous => ({ ...previous, [item.id]: content }));
              })} className="mb-2 text-sm text-teal-300">Переглянути зображення</button>
            : <img src={previews[item.id] || item.content} alt={item.name} className="mb-2 max-h-48 max-w-full rounded object-contain" />)}
        {item.kind === 'text' && <p className="mb-2 whitespace-pre-wrap break-words text-sm text-slate-200">{item.content}</p>}
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm text-slate-300">{item.name}</span>
          <button type="button" onClick={() => void download(item)} aria-label="Завантажити вкладення" title="Завантажити"
            className="rounded-lg p-2 text-slate-400 hover:text-white"><Download className="h-4 w-4" /></button>
          <button type="button" disabled={busy} onClick={() => void run(() => removeTaskAttachment(workspaceId, item))}
            aria-label="Видалити вкладення" title="Видалити" className="rounded-lg p-2 text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>)}
    </div>
    <div className="mt-3 flex flex-wrap gap-2">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">
        <Paperclip className="h-4 w-4" /> Файл або фото
        <input type="file" className="sr-only" disabled={busy} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void run(async () => {
            const content = await readAttachmentFile(file);
            await addTaskAttachment(workspaceId, { taskKey, kind: 'file', name: file.name.slice(0, 200) || 'Файл',
              mime: file.type || 'application/octet-stream', content });
          });
        }} />
      </label>
      <button type="button" onClick={() => setAddingText(value => !value)}
        className="inline-flex items-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200">
        <FileText className="h-4 w-4" /> Текст
      </button>
    </div>
    {addingText && <form className="mt-3" onSubmit={event => {
      event.preventDefault();
      if (text.trim()) void run(async () => {
        await addTaskAttachment(workspaceId, { taskKey, kind: 'text', name: 'Текстова примітка', content: text.trim() });
        setText(''); setAddingText(false);
      });
    }}>
      <textarea value={text} onChange={event => setText(event.target.value)} maxLength={MAX_ATTACHMENT_TEXT}
        aria-label="Текст вкладення" className="w-full rounded-lg border border-[#4b636d] bg-[#1b2b33] p-2 text-sm text-white" />
      <button disabled={busy || !text.trim()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">Додати текст</button>
    </form>}
    <p className="mt-2 text-xs text-slate-400">До 3 МБ на файл.</p>
    {error && <div role="alert" className="mt-2 text-sm text-rose-300">
      <p>{error}</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}
        className="mt-2 rounded-lg border border-[#4b636d] px-3 py-2 text-slate-200">Спробувати ще раз</button>
    </div>}
  </section>;
}
