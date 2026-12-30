import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  HardDrive,
  Link2,
  Loader2,
  Paperclip,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { googleDrivePreviewUrl, isGoogleDrivePickerConfigured, pickGoogleDriveFile } from '../../lib/googleDrivePicker';
import { isHtmlDocument } from '../../lib/htmlPreview';
import {
  addTaskAttachment,
  attachmentBlob,
  loadAttachmentContent,
  MAX_ATTACHMENT_TEXT,
  readAttachmentFile,
  removeTaskAttachment,
  subscribeTaskAttachments,
  type TaskAttachment,
} from '../../lib/taskAttachments';
import { MarkdownContent } from '../ui/MarkdownContent';
import { Modal } from '../ui/Modal';
import { PasteTextButton } from '../ui/PasteTextButton';

function canvaEmbedUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (!/(^|\.)canva\.com$/i.test(parsed.hostname)) return null;
    const match = parsed.pathname.match(/\/design\/([A-Za-z0-9_-]+)/);
    if (!match) return null;
    return `https://www.canva.com/design/${match[1]}/view?embed`;
  } catch {
    return null;
  }
}

function isLinkAttachment(item: TaskAttachment): boolean {
  return item.kind === 'text' && (item.mime === 'text/uri-list' || /^https?:\/\/\S+$/i.test(item.content.trim()));
}

function linkPreviewUrl(url: string): string | null {
  return googleDrivePreviewUrl(url) ?? canvaEmbedUrl(url);
}

type ModalPreview =
  | { name: string; url: string; kind: 'pdf' | 'image'; isBlob: boolean }
  | { name: string; url: string; originalUrl: string; kind: 'embed'; isBlob: false }
  | { name: string; content: string; kind: 'html' | 'markdown'; isBlob: false };

export function TaskAttachments({
  workspaceId,
  taskKey,
  onCountChange,
}: {
  workspaceId: string;
  taskKey: string;
  onCountChange?: (count: number) => void;
}) {
  const [items, setItems] = useState<TaskAttachment[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [modalPreview, setModalPreview] = useState<ModalPreview | null>(null);
  const [dragging, setDragging] = useState(false);
  const [addMode, setAddMode] = useState<'none' | 'note' | 'link'>('none');
  const [editingItem, setEditingItem] = useState<TaskAttachment | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [noteContent, setNoteContent] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const driveAvailable = isGoogleDrivePickerConfigured();

  useEffect(() => {
    onCountChange?.(items.length);
  }, [items.length, onCountChange]);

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
      if (isLinkAttachment(item)) {
        const url = item.content.trim();
        const embed = linkPreviewUrl(url);
        if (embed) {
          setModalPreview({ name: item.name, url: embed, originalUrl: url, kind: 'embed', isBlob: false });
        } else {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        return;
      }
      if (item.kind === 'text') {
        const kind = isHtmlDocument(item.content) ? 'html' : 'markdown';
        setModalPreview({ name: item.name, content: item.content, kind, isBlob: false });
        return;
      }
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

  const saveNoteAttachment = () => {
    const trimmed = noteContent.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_ATTACHMENT_TEXT) {
      setError(`Текст примітки не має перевищувати ${MAX_ATTACHMENT_TEXT} символів.`);
      return;
    }
    const name = (trimmed.split('\n')[0] || 'Примітка').slice(0, 120);
    const prevItem = editingItem;
    void run(async () => {
      await addTaskAttachment(workspaceId, {
        taskKey,
        kind: 'text',
        name,
        mime: isHtmlDocument(trimmed) ? 'text/html' : 'text/markdown',
        content: trimmed,
      });
      if (prevItem) await removeTaskAttachment(workspaceId, prevItem);
      setEditingItem(null);
      setNoteContent('');
      setAddMode('none');
    });
  };

  const saveLinkAttachment = () => {
    const raw = linkUrl.trim();
    if (!raw) return;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const name = url.replace(/^https?:\/\//i, '').slice(0, 180);
    const prevItem = editingItem;
    void run(async () => {
      await addTaskAttachment(workspaceId, {
        taskKey,
        kind: 'text',
        name,
        mime: 'text/uri-list',
        content: url,
      });
      if (prevItem) await removeTaskAttachment(workspaceId, prevItem);
      setEditingItem(null);
      setLinkUrl('');
      setAddMode('none');
    });
  };

  const startEdit = (item: TaskAttachment) => {
    setEditingItem(item);
    setExpanded(true);
    if (isLinkAttachment(item)) {
      setLinkUrl(item.content.trim());
      setAddMode('link');
    } else {
      setNoteContent(item.content);
      setAddMode('note');
    }
  };

  const pickDriveAttachment = () => {
    void run(async () => {
      const picked = await pickGoogleDriveFile();
      if (!picked) return;
      await addTaskAttachment(workspaceId, {
        taskKey,
        kind: 'text',
        name: picked.name.slice(0, 180) || 'Файл Google Диска',
        mime: 'text/uri-list',
        content: picked.url,
      });
    });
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

  const handleSmartPasteText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (/^https?:\/\/\S+$/i.test(trimmed)) {
      const name = trimmed.replace(/^https?:\/\//i, '').slice(0, 180);
      void run(async () => {
        await addTaskAttachment(workspaceId, {
          taskKey,
          kind: 'text',
          name,
          mime: 'text/uri-list',
          content: trimmed,
        });
      });
      return;
    }
    if (trimmed.length > MAX_ATTACHMENT_TEXT) {
      setError(`Текст примітки не має перевищувати ${MAX_ATTACHMENT_TEXT} символів.`);
      return;
    }
    const name = (trimmed.split('\n')[0] || 'Примітка').slice(0, 120);
    void run(async () => {
      await addTaskAttachment(workspaceId, {
        taskKey,
        kind: 'text',
        name,
        mime: isHtmlDocument(trimmed) ? 'text/html' : 'text/markdown',
        content: trimmed,
      });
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
    <button
      type="button"
      aria-expanded={expanded}
      onClick={() => setExpanded(prev => !prev)}
      className={`flex w-full items-center justify-between gap-2 text-left ${expanded ? 'mb-3' : ''}`}
    >
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
        {dragging ? 'Відпусти файл, щоб прикріпити…' : `Вкладення (${items.length})`}
      </span>
      <ChevronDown
        className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
      />
    </button>
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="min-h-0 overflow-hidden">
    <div className="space-y-2">
      {items.map(item => {
        const isLink = isLinkAttachment(item);
        const linkUrlVal = isLink ? item.content.trim() : '';
        const embedUrl = isLink ? linkPreviewUrl(linkUrlVal) : null;
        const canPreviewFile =
          item.kind === 'file' &&
          (/^application\/pdf$/i.test(item.mime ?? '') ||
            /\.pdf$/i.test(item.name) ||
            /^image\/(png|jpeg|webp|gif|avif)$/i.test(item.mime ?? ''));
        const isImage = item.kind === 'file' && /^image\/(png|jpeg|webp|gif|avif)$/i.test(item.mime ?? '');
        const isHtml = item.kind === 'text' && !isLink && isHtmlDocument(item.content);
        const showTextSnippet =
          item.kind === 'text' &&
          !isLink &&
          !isHtml &&
          item.content.trim() !== item.name.trim();
        const showPreviewBtn = canPreviewFile || (item.kind === 'text' && !isLink) || Boolean(embedUrl);

        return <div
        key={item.id}
        onClick={(event) => {
          if ((event.target as Element).closest('button, a')) return;
          if (showPreviewBtn) void run(() => openPreview(item));
        }}
        title={showPreviewBtn ? 'Натисни, щоб переглянути' : undefined}
        className={`rounded-lg border border-[#39545a] bg-[#1b2b33] p-2.5 transition-colors ${showPreviewBtn ? 'cursor-pointer hover:border-teal-400/50 hover:bg-[#20333c]' : ''}`}>
        {isImage && !item.chunkCount && (
          <img src={item.content} alt={item.name} className="mb-2 max-h-48 max-w-full rounded object-contain" />
        )}
        {isHtml && (
          <p className="mb-1 text-[11px] text-teal-300/80">HTML-документ</p>
        )}
        {showTextSnippet && (
          <p className="mb-1.5 line-clamp-2 whitespace-pre-wrap break-words text-xs text-slate-400">
            {item.content}
          </p>
        )}
        <div className="flex items-center gap-2">
          {isLink ? (
            <Link2 className="h-4 w-4 shrink-0 text-teal-300/80" />
          ) : item.kind === 'text' ? (
            <FileText className="h-4 w-4 shrink-0 text-teal-300/80" />
          ) : (
            <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          {isLink ? (
            <span className="min-w-0 flex-1 truncate text-sm text-teal-200">
              {item.name}
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{item.name}</span>
          )}
          {showPreviewBtn && (
            <button type="button" disabled={busy} onClick={() => void run(() => openPreview(item))} aria-label="Переглянути" title="Переглянути"
              className="rounded-lg p-2 text-teal-300 hover:bg-teal-500/15 hover:text-white"><Eye className="h-4 w-4" /></button>
          )}
          {item.kind === 'text' && (
            <button type="button" disabled={busy} onClick={() => startEdit(item)} aria-label="Редагувати" title="Редагувати"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><Pencil className="h-4 w-4" /></button>
          )}
          {isLink ? (
            <a href={linkUrlVal} target="_blank" rel="noopener noreferrer" aria-label="Відкрити посилання" title="Відкрити у новій вкладці"
              className="rounded-lg p-2 text-slate-400 hover:text-white"><ExternalLink className="h-4 w-4" /></a>
          ) : (
            <button type="button" onClick={() => void download(item)} aria-label="Завантажити вкладення" title="Завантажити"
              className="rounded-lg p-2 text-slate-400 hover:text-white"><Download className="h-4 w-4" /></button>
          )}
          <button type="button" disabled={busy} onClick={() => void run(() => removeTaskAttachment(workspaceId, item))}
            aria-label="Видалити вкладення" title="Видалити" className="rounded-lg p-2 text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>;
      })}
    </div>

    {addMode === 'note' && (
      <div className="mt-3 space-y-2 rounded-xl border border-[#39545a] bg-[#1b2b33] p-3">
        <textarea
          rows={4}
          autoFocus
          value={noteContent}
          onChange={e => setNoteContent(e.target.value)}
          onPaste={event => {
            const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith('image/'));
            if (file) {
              event.preventDefault();
              uploadFiles([file]);
            }
          }}
          placeholder="Текст примітки (підтримується Markdown або HTML + CSS)..."
          className="w-full rounded-lg border border-[#39545a] bg-[#132026] p-2.5 font-mono text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:border-teal-400/60"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => { setAddMode('none'); setEditingItem(null); setNoteContent(''); }}
            className="rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:text-white">Скасувати</button>
          <button type="button" disabled={busy || !noteContent.trim()} onClick={saveNoteAttachment}
            className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-40">
            {editingItem ? 'Зберегти зміни' : 'Додати примітку'}
          </button>
        </div>
      </div>
    )}

    {addMode === 'link' && (
      <div className="mt-3 space-y-2 rounded-xl border border-[#39545a] bg-[#1b2b33] p-3">
        <input
          type="text"
          autoFocus
          value={linkUrl}
          onChange={e => setLinkUrl(e.target.value)}
          placeholder="https://... (Google Диск, Canva або будь-яке посилання)"
          className="w-full rounded-lg border border-[#39545a] bg-[#132026] px-2.5 py-1.5 text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:border-teal-400/60"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => { setAddMode('none'); setEditingItem(null); setLinkUrl(''); }}
            className="rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:text-white">Скасувати</button>
          <button type="button" disabled={busy || !linkUrl.trim()} onClick={saveLinkAttachment}
            className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-40">
            {editingItem ? 'Зберегти зміни' : 'Додати посилання'}
          </button>
        </div>
      </div>
    )}

    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 hover:text-white ${busy ? 'opacity-60' : ''}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-teal-300" /> : <Paperclip className="h-4 w-4" />}
        {busy ? 'Завантаження…' : 'Файл або фото'}
        <input type="file" multiple className="sr-only" disabled={busy} onChange={event => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          uploadFiles(files);
        }} />
      </label>
      <button type="button" disabled={busy} onClick={() => { setEditingItem(null); setNoteContent(''); setAddMode(prev => prev === 'note' && !editingItem ? 'none' : 'note'); }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 hover:text-white disabled:opacity-50">
        <FileText className="h-4 w-4" /> Примітка
      </button>
      <button type="button" disabled={busy} onClick={() => { setEditingItem(null); setLinkUrl(''); setAddMode(prev => prev === 'link' && !editingItem ? 'none' : 'link'); }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 hover:text-white disabled:opacity-50">
        <Link2 className="h-4 w-4" /> Посилання
      </button>
      {driveAvailable && (
        <button type="button" disabled={busy} onClick={pickDriveAttachment}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#4b636d] px-3 py-2 text-sm text-slate-200 hover:text-white disabled:opacity-50">
          <HardDrive className="h-4 w-4" /> Google Диск
        </button>
      )}
      <PasteTextButton
        onText={handleSmartPasteText}
        onImage={file => uploadFiles([file])}
        onFallback={() => setAddMode('note')}
      />
    </div>
    <p className="mt-2 text-xs text-slate-400">До 3 МБ на файл. Вкладення зберігаються автоматично одразу після додавання.</p>
    {error && <div role="alert" className="mt-2 text-sm text-rose-300">
      <p>{error}</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}
        className="mt-2 rounded-lg border border-[#4b636d] px-3 py-2 text-slate-200">Спробувати ще раз</button>
    </div>}
      </div>
    </div>
    {modalPreview && (
      <Modal
        onClose={closeModalPreview}
        ariaLabel={`Перегляд: ${modalPreview.name}`}
        zIndexClass="z-[130]"
        panelClassName="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#39545a] bg-[#1e2f35] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#324a52] px-4 py-3">
          <h3 className="truncate text-sm font-semibold text-white">{modalPreview.name}</h3>
          <div className="flex shrink-0 items-center gap-1">
            {modalPreview.kind === 'embed' && (
              <a
                href={modalPreview.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                title="Відкрити у новій вкладці"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            <button type="button" aria-label="Закрити" onClick={closeModalPreview}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#0f1a20] p-2">
          {modalPreview.kind === 'pdf' || modalPreview.kind === 'embed' ? (
            <iframe src={modalPreview.url} title={modalPreview.name} className="h-full w-full rounded-lg border-0 bg-white" />
          ) : modalPreview.kind === 'html' ? (
            <iframe sandbox="allow-scripts" allow="clipboard-write" srcDoc={modalPreview.content} title={modalPreview.name} className="h-full w-full rounded-lg border-0 bg-white" />
          ) : modalPreview.kind === 'markdown' ? (
            <div className="markdown-card prose prose-invert prose-sm h-full w-full max-w-none overflow-y-auto rounded-lg bg-[#1b2b33] p-5 text-slate-200 md:prose-base">
              <MarkdownContent text={modalPreview.content} />
            </div>
          ) : modalPreview.kind === 'image' ? (
            <img src={modalPreview.url} alt={modalPreview.name} className="max-h-full max-w-full rounded-lg object-contain" />
          ) : null}
        </div>
      </Modal>
    )}
  </section>;
}
