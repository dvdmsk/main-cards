import { useEffect, useState } from 'react';
import { Download, Eye, GripVertical, Loader2, Paperclip, Trash2, X } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { addTaskAttachment, attachmentBlob, loadAttachmentContent, readAttachmentFile, removeTaskAttachment,
  subscribeTaskAttachments, type TaskAttachment } from '../../lib/taskAttachments';
import { Modal } from '../ui/Modal';

export function TaskAttachments({ workspaceId, taskKey }: { workspaceId: string; taskKey: string }) {
  const [items, setItems] = useState<TaskAttachment[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [modalPreview, setModalPreview] = useState<{ name: string; url: string; kind: 'pdf' | 'image'; isBlob: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) return;
    const clear = () => setDragging(false);
    window.addEventListener('dragend', clear);
    window.addEventListener('drop', clear);
    return () => {
      window.removeEventListener('dragend', clear);
      window.removeEventListener('drop', clear);
    };
  }, [dragging]);

  const closeModalPreview = () => {
    if (modalPreview?.isBlob) URL.revokeObjectURL(modalPreview.url);
    setModalPreview(null);
  };

  const openPreview = async (item: TaskAttachment) => {
    try {
      const content = await loadAttachmentContent(workspaceId, item);
      const isPdf = /^application\/pdf$/i.test(item.mime ?? '') || /\.pdf$/i.test(item.name);
      if (isPdf) {
        const url = URL.createObjectURL(attachmentBlob(content));
        setModalPreview({ name: item.name, url, kind: 'pdf', isBlob: true });
      } else {
        setModalPreview({ name: item.name, url: content, kind: 'image', isBlob: false });
      }
    } catch {
      setError('Не вдалося відкрити прев’ю файлу.');
    }
  };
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

  const uploadFiles = (files: File[]) => {
    if (!files.length) return;
    void run(async () => {
      for (const file of files) {
        const content = await readAttachmentFile(file);
        await addTaskAttachment(workspaceId, {
          taskKey,
          kind: 'file',
          name: file.name.slice(0, 200) || 'Файл',
          mime: file.type || 'application/octet-stream',
          content,
        });
      }
    });
  };

  return <section
    onDragOver={(event) => {
      if (Array.from(event.dataTransfer.types).includes('Files')) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        if (!dragging) setDragging(true);
      }
    }}
    onDragLeave={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
    }}
    onDrop={(event) => {
      const files = Array.from(event.dataTransfer.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      event.stopPropagation();
      setDragging(false);
      uploadFiles(files);
    }}
    className={`mt-5 rounded-xl border border-[#39545a] bg-[#23343d] p-4 transition-colors ${dragging ? 'drop-zone-active' : ''}`}>
    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{dragging ? 'Відпусти файл, щоб прикріпити…' : `Вкладення (${items.length})`}</h3>
    <div className="space-y-2">
      {items.map(item => <div
        key={item.id}
        draggable
        onDragStart={(event) => {
          const md = `[${item.name}](attachment:${workspaceId}/${encodeURIComponent(taskKey)}/${item.id})`;
          event.dataTransfer.effectAllowed = 'copy';
          event.dataTransfer.setData('application/x-mindcards-link', md);
          event.dataTransfer.setData('text/plain', md);
        }}
        title="Перетягни в текст нотатки або опису задачі"
        className="cursor-grab rounded-lg border border-[#39545a] bg-[#1b2b33] p-2 active:cursor-grabbing">
        {item.kind === 'file' && /^image\/(png|jpeg|webp|gif|avif)$/i.test(item.mime ?? '') &&
          (item.chunkCount && !previews[item.id]
            ? <button type="button" onClick={() => void run(async () => {
                const content = await loadAttachmentContent(workspaceId, item);
                setPreviews(previous => ({ ...previous, [item.id]: content }));
              })} className="mb-2 text-sm text-teal-300">Переглянути зображення</button>
            : <img src={previews[item.id] || item.content} alt={item.name} className="mb-2 max-h-48 max-w-full rounded object-contain" />)}
        {item.kind === 'text' && <p className="mb-2 whitespace-pre-wrap break-words text-sm text-slate-200">{item.content}</p>}
        <div className="flex items-center gap-2">
          <GripVertical className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="min-w-0 flex-1 truncate text-sm text-slate-300">{item.name}</span>
          {item.kind === 'file' && (/^application\/pdf$/i.test(item.mime ?? '') || /\.pdf$/i.test(item.name) || /^image\/(png|jpeg|webp|gif|avif)$/i.test(item.mime ?? '')) && (
            <button type="button" disabled={busy} onClick={() => void run(() => openPreview(item))} aria-label="Переглянути файл" title="Переглянути"
              className="rounded-lg p-2 text-teal-300 hover:bg-teal-500/15 hover:text-white"><Eye className="h-4 w-4" /></button>
          )}
          <button type="button" onClick={() => void download(item)} aria-label="Завантажити вкладення" title="Завантажити"
            className="rounded-lg p-2 text-slate-400 hover:text-white"><Download className="h-4 w-4" /></button>
          <button type="button" disabled={busy} onClick={() => void run(() => removeTaskAttachment(workspaceId, item))}
            aria-label="Видалити вкладення" title="Видалити" className="rounded-lg p-2 text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>)}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 ${busy ? 'opacity-60' : ''}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-teal-300" /> : <Paperclip className="h-4 w-4" />}
        {busy ? 'Завантаження…' : 'Файл або фото'}
        <input type="file" multiple className="sr-only" disabled={busy} onChange={event => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          uploadFiles(files);
        }} />
      </label>
    </div>
    <p className="mt-2 text-xs text-slate-400">До 3 МБ на файл. Вкладення зберігаються автоматично одразу після додавання.</p>
    {error && <div role="alert" className="mt-2 text-sm text-rose-300">
      <p>{error}</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}
        className="mt-2 rounded-lg border border-[#4b636d] px-3 py-2 text-slate-200">Спробувати ще раз</button>
    </div>}
    {modalPreview && (
      <Modal
        onClose={closeModalPreview}
        ariaLabel={`Перегляд: ${modalPreview.name}`}
        zIndexClass="z-[130]"
        panelClassName="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#324a52] px-4 py-3">
          <h3 className="truncate text-sm font-semibold text-white">{modalPreview.name}</h3>
          <button type="button" aria-label="Закрити" onClick={closeModalPreview}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#0f1a20] p-2">
          {modalPreview.kind === 'pdf' ? (
            <iframe src={modalPreview.url} title={modalPreview.name} className="h-full w-full rounded-lg border-0 bg-white" />
          ) : (
            <img src={modalPreview.url} alt={modalPreview.name} className="max-h-full max-w-full rounded-lg object-contain" />
          )}
        </div>
      </Modal>
    )}
  </section>;
}
