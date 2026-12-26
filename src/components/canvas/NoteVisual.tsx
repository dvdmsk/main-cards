import { lazy, Suspense, useState } from 'react';
import { BookOpen, FileText, FolderKanban, Lightbulb, ImagePlus, CalendarDays, Search, ListTodo, Library, Gavel, UserRound, Map, Archive, Smile, type LucideIcon } from 'lucide-react';
import type { CardItem, NoteVisual, NoteVisualType } from '../../types/card';
import { compressImageToDataUrl } from '../../lib/clipboard';
import { createId } from '../../lib/tree';
import { Modal } from '../ui/Modal';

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
  return <div className="flex h-24 items-center justify-center rounded-t-xl border-b border-[#39545a] bg-gradient-to-br from-teal-700/45 via-[#24444a] to-indigo-700/25">
    {Icon ? <Icon aria-label={entry?.label} className="h-10 w-10 text-teal-200" /> : <span className="text-4xl">{visual.value}</span>}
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
  const choice = (active: boolean) => 'rounded-lg border px-3 py-2 text-sm ' + (active ? 'border-teal-400 bg-teal-700/30 text-white' : 'border-[#4b636d] text-slate-300');
  return <Modal ariaLabel="Вигляд нотатки" onClose={onClose} zIndexClass="z-[120]">
    <h2 className="mb-2 text-lg font-semibold text-white">Вигляд нотатки</h2>
    <p className="mb-3 text-sm text-slate-400">Колір, тип і зображення для графа.</p>
    <div className="space-y-3">
      <button type="button" className={choice(!visual)} onClick={() => setVisual(null)}>Без позначки</button>
      <div>
        <p className="mb-1 text-sm text-slate-300">Колір нотатки</p>
        <div className="flex flex-wrap items-center gap-2">
          {['#5ddbc3', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#facc15', '#4ade80', '#94a3b8'].map(value =>
            <button key={value} type="button" aria-label={'Колір ' + value} aria-pressed={color === value}
              onClick={() => setColor(value)} style={{ background: value }}
              className={'h-7 w-7 rounded-full ' + (color === value ? 'ring-2 ring-white ring-offset-2 ring-offset-[#203139]' : '')} />)}
          <input type="color" aria-label="Власний колір" value={color || '#5ddbc3'} onChange={event => setColor(event.target.value)} />
          {color && <button type="button" className="text-xs text-slate-300" onClick={() => setColor('')}>За замовчуванням</button>}
        </div>
      </div>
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
        <div className="flex flex-wrap gap-2">{images.map(image => <button key={image.id} type="button"
          aria-label={image.name ?? 'Зображення'} aria-pressed={visual?.kind === 'image' && visual.value === image.id}
          className={choice(visual?.kind === 'image' && visual.value === image.id)}
          onClick={() => setVisual({ kind: 'image', value: image.id })}>
          <img src={image.dataUrl} alt="" className="h-9 w-9 rounded object-cover" /></button>)}</div>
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
    <div className="mt-4 flex justify-end gap-3">
      <button type="button" onClick={onClose} className="text-sm text-slate-300">Скасувати</button>
      <button type="button" disabled={busy} onClick={() => {
        setBusy(true);
        void Promise.resolve().then(() => onSave({ graphVisual: visual, graphColor: color || null, ...(images !== card.images ? { images } : {}) }))
          .then(onClose).catch(() => setError('Не вдалося зберегти позначку.')).finally(() => setBusy(false));
      }} className="rounded-lg bg-teal-700 px-3 py-2 text-sm text-white">Зберегти</button>
    </div>
  </Modal>;
}
