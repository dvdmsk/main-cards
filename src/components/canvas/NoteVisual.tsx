import { lazy, Suspense, useState } from 'react';
import { BookOpen, FileText, FolderKanban, Lightbulb, ImagePlus, CalendarDays, RotateCcw, Search, ListTodo, Library, Gavel, UserRound, Map, Archive, Smile, X, type LucideIcon } from 'lucide-react';
import type { CardItem, NoteVisual, NoteVisualType } from '../../types/card';
import { compressImageToDataUrl } from '../../lib/clipboard';
import { createId } from '../../lib/tree';
import { Modal } from '../ui/Modal';
import { NoteColorPicker } from './NoteColorPicker';

const EmojiPicker = lazy(() => import('emoji-picker-react'));

const types: Record<NoteVisualType, { label: string; icon: LucideIcon }> = {
  idea: { label: 'Ідея', icon: Lightbulb },
  document: { label: 'Документ', icon: FileText },
  project: { label: 'Проєкт', icon: FolderKanban },
  reference: { label: 'Довідка', icon: BookOpen },
  meeting: { label: 'Зустріч', icon: CalendarDays },
  research: { label: 'Дослідження', icon: Search },
  task: { label: 'Завдання', icon: ListTodo },
  resource: { label: 'Ресурс', icon: Library },
  decision: { label: 'Рішення', icon: Gavel },
  person: { label: 'Людина', icon: UserRound },
  plan: { label: 'План', icon: Map },
  archive: { label: 'Архів', icon: Archive },
};

export function NoteVisualMark({ card }: { card: CardItem }) {
  const visual = card.graphVisual;
  if (!visual) return null;
  if (visual.kind === 'emoji') return <span aria-hidden="true" className="shrink-0 text-lg leading-5">{visual.value}</span>;
  if (visual.kind === 'type') {
    const entry = types[visual.value];
    if (!entry) return null;
    const Icon = entry.icon;
    return <Icon aria-label={entry.label} className="h-5 w-5 shrink-0 text-teal-300" />;
  }
  const image = card.images.find(item => item.id === visual.value);
  return image ? <img src={image.dataUrl} alt="" className="h-7 w-7 shrink-0 rounded-md object-cover" /> : null;
}

export function NoteVisualBanner({ card }: { card: CardItem }) {
  const visual = card.graphVisual;
  if (!visual) return null;
  if (visual.kind === 'image') {
    const image = card.images.find(item => item.id === visual.value);
    return image ? <img src={image.dataUrl} alt="" className="block h-28 w-full rounded-t-xl object-cover" /> : null;
  }
  const entry = visual.kind === 'type' ? types[visual.value] : null;
  if (visual.kind === 'type' && !entry) return null;
  const Icon = entry?.icon;
  return <div className="graph-note-banner flex h-24 items-center justify-center rounded-t-xl border-b">
    {Icon ? <Icon aria-label={entry?.label} className="h-10 w-10" /> : <span className="text-4xl">{visual.value}</span>}
  </div>;
}

export function NoteVisualDialog({ card, onSave, onClose }: {
  card: CardItem; onSave: (patch: Partial<CardItem>) => void | Promise<void>; onClose: () => void;
}) {
  const [visual, setVisual] = useState<NoteVisual | null>(card.graphVisual ?? null);
  const [images, setImages] = useState(card.images);
  const [emoji, setEmoji] = useState(card.graphVisual?.kind === 'emoji' ? card.graphVisual.value : '');
  const [color, setColor] = useState(card.graphColor ?? '');
  const [showEmoji, setShowEmoji] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const visualDirty = JSON.stringify(visual) !== JSON.stringify(card.graphVisual ?? null);
  const colorDirty = (color || '') !== (card.graphColor ?? '');
  const imagesDirty = images.length !== card.images.length || images.some((item, i) => item.id !== card.images[i]?.id);
  const isDirty = visualDirty || colorDirty || imagesDirty;
  const reset = () => {
    setVisual(card.graphVisual ?? null);
    setImages(card.images);
    setEmoji(card.graphVisual?.kind === 'emoji' ? card.graphVisual.value : '');
    setColor(card.graphColor ?? '');
    setShowEmoji(false);
    setError('');
  };
  const choice = (active: boolean) => 'rounded-lg border px-3 py-2 text-sm transition-all ' + (active ? 'note-visual-active font-semibold text-white' : 'border-[#4b636d] text-slate-300 hover:text-white');
  return <Modal ariaLabel="Вигляд нотатки" accentColor={color} onClose={onClose} zIndexClass="z-[120]" panelClassName="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <div className="mb-2 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-white">Вигляд нотатки</h2>
      <button type="button" onClick={onClose} aria-label="Закрити" title="Закрити"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
        <X className="h-5 w-5" />
      </button>
    </div>
    <p className="mb-3 text-sm text-slate-400">Колір, тип і зображення для графа.</p>
    <div className="space-y-3">
      <button type="button" className={choice(!visual)} onClick={() => setVisual(null)}>Без позначки</button>
      <NoteColorPicker color={color} onChange={setColor} />
      <div>
        <button type="button" aria-expanded={showEmoji} className={choice(visual?.kind === 'emoji')}
          onClick={() => setShowEmoji(value => !value)}><Smile className="mr-1 inline h-4 w-4" /> {emoji || 'Обрати емодзі'}</button>
        {showEmoji && <div className="mt-2 max-w-full overflow-auto">
          <Suspense fallback={<p className="text-sm text-slate-400">Завантаження емодзі…</p>}>
            <EmojiPicker emojiStyle="native" lazyLoadEmojis searchPlaceholder="Пошук емодзі"
              width="100%" height={320} onEmojiClick={item => {
                setEmoji(item.emoji); setVisual({ kind: 'emoji', value: item.emoji }); setShowEmoji(false);
              }} />
          </Suspense>
        </div>}
      </div>
      <div><p className="mb-1 text-sm text-slate-300">Тип нотатки</p>
        <div className="flex flex-wrap gap-2">{(Object.entries(types) as [NoteVisualType, typeof types[NoteVisualType]][]).map(([value, { label, icon: Icon }]) =>
          <button key={value} type="button" className={choice(visual?.kind === 'type' && visual.value === value)}
            onClick={() => setVisual({ kind: 'type', value })}><Icon className="mr-1 inline h-4 w-4" />{label}</button>)}</div>
      </div>
      <div><p className="mb-1 text-sm text-slate-300">Зображення</p>
        <div className="flex flex-wrap gap-2">{images.map(image => (
          <div key={image.id} className="relative">
            <button type="button"
              aria-label={image.name ?? 'Зображення'} aria-pressed={visual?.kind === 'image' && visual.value === image.id}
              className={choice(visual?.kind === 'image' && visual.value === image.id)}
              onClick={() => setVisual({ kind: 'image', value: image.id })}>
              <img src={image.dataUrl} alt="" className="h-9 w-9 rounded object-cover" />
            </button>
            <button type="button"
              aria-label={`Видалити зображення ${image.name ?? ''}`.trim()}
              title="Видалити зображення"
              onClick={() => {
                setImages(previous => previous.filter(item => item.id !== image.id));
                if (visual?.kind === 'image' && visual.value === image.id) setVisual(null);
              }}
              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-rose-600 text-white shadow hover:bg-rose-500">
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}</div>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm text-teal-300">
          <ImagePlus className="h-4 w-4" /> Завантажити своє
          <input type="file" accept="image/*" className="sr-only" onChange={event => {
            const file = event.target.files?.[0];
            if (!file) return;
            setBusy(true); setError('');
            void compressImageToDataUrl(file, 256, 0.7).then(dataUrl => {
              const id = createId();
              setImages(previous => [...previous, { id, dataUrl, name: file.name }]);
              setVisual({ kind: 'image', value: id });
            }).catch(() => setError('Не вдалося прочитати зображення.')).finally(() => setBusy(false));
            event.target.value = '';
          }} />
        </label>
      </div>
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
      {isDirty && (
        <button type="button" disabled={busy} onClick={reset}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50">
          <RotateCcw className="h-4 w-4" /> Відмінити
        </button>
      )}
      <button type="button" onClick={onClose} className="h-9 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/10">Скасувати</button>
      <button type="button" disabled={busy} onClick={() => {
        setBusy(true);
        void Promise.resolve().then(() => onSave({ graphVisual: visual, graphColor: color || null, ...(images !== card.images ? { images } : {}) }))
          .then(onClose).catch(() => setError('Не вдалося зберегти позначку.')).finally(() => setBusy(false));
      }} className="h-9 rounded-lg bg-teal-700 px-3.5 text-sm font-semibold text-white">Зберегти</button>
    </div>
  </Modal>;
}
