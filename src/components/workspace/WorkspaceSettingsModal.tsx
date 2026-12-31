import { useState, type CSSProperties } from 'react';
import EmojiPicker, { Categories, EmojiStyle, Theme } from 'emoji-picker-react';
import { Check, Pencil, Plus, Settings2, Trash2, Users, X, LogOut } from 'lucide-react';
import type { Workspace, WorkspaceAppearance } from '../../types/card';
import { useBackLayer } from '../../hooks/useBackStack';
import { Modal } from '../ui/Modal';

const colors = ['#14a890', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#eab308', '#4ade80', '#94a3b8'];

const PICKER_CATEGORIES = [
  { category: Categories.OBJECTS, name: 'Предмети' },
  { category: Categories.SMILEYS_PEOPLE, name: 'Смайли і люди' },
  { category: Categories.SYMBOLS, name: 'Символи' },
  { category: Categories.ACTIVITIES, name: 'Активності' },
  { category: Categories.TRAVEL_PLACES, name: 'Подорожі й місця' },
  { category: Categories.ANIMALS_NATURE, name: 'Природа і тварини' },
  { category: Categories.FOOD_DRINK, name: 'Їжа та напої' },
  { category: Categories.FLAGS, name: 'Прапори' },
];

export const defaultAppearance: WorkspaceAppearance = { color: colors[0], icon: '🗂️' };

interface Props {
  workspaces: Workspace[];
  selectedId: string;
  userId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: (name: string, appearance: WorkspaceAppearance) => Promise<void>;
  onSave: (id: string, name: string, appearance: WorkspaceAppearance) => Promise<void>;
  onShare: (id: string) => void;
  onDelete: (id: string) => void;
  onLeave: (id: string) => void;
}

export function WorkspaceSettingsModal(props: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [appearance, setAppearance] = useState<WorkspaceAppearance>(defaultAppearance);
  const [slot, setSlot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useBackLayer(editing !== null, () => setEditing(null));

  const start = (ws?: Workspace) => {
    const nextAppearance = ws?.appearance ?? defaultAppearance;
    setName(ws?.name ?? '');
    setAppearance(nextAppearance);
    setEditing(ws?.id ?? 'new');
    const matchesPreset = colors.some(c => c.toLowerCase() === nextAppearance.color.toLowerCase());
    const customIdx = nextAppearance.customColors?.findIndex(
      c => c.toLowerCase() === nextAppearance.color.toLowerCase(),
    ) ?? -1;
    setSlot(!matchesPreset && customIdx >= 0 ? customIdx : null);
    setError('');
  };

  const custom = Array.from({ length: 8 }, (_, i) => appearance.customColors?.[i] ?? colors[i]);

  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const value = { ...appearance, customColors: custom };
      if (editing === 'new') await props.onCreate(name.trim(), value);
      else if (editing) await props.onSave(editing, name.trim(), value);
      setEditing(null);
    } catch (cause) {
      console.error('Workspace save failed:', cause);
      setError('Не вдалося зберегти робочий простір. Спробуй ще раз.');
    } finally {
      setBusy(false);
    }
  };

  return <Modal ariaLabel="Робочі простори" onClose={props.onClose} onBack={editing ? () => setEditing(null) : undefined} zIndexClass="z-[110]"
    accentColor={editing ? appearance.color : null}
    panelClassName="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><Settings2 className="h-5 w-5" />
        {editing === 'new' ? 'Новий робочий простір' : editing ? 'Налаштування простору' : 'Робочі простори'}</h2>
      <button type="button" aria-label={editing ? 'Назад до списку' : 'Закрити'} onClick={() => (editing ? setEditing(null) : props.onClose())} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><X className="h-5 w-5" /></button>
    </div>
    {editing ? <form onSubmit={e => { e.preventDefault(); void save(); }}>
      <label className="mb-1 block text-sm text-slate-300" htmlFor="workspace-settings-name">Назва та іконка</label>
      <div className="mb-4 flex items-center gap-2.5">
        <span
          title="Обрана іконка"
          aria-label={'Обрана іконка: ' + appearance.icon}
          style={{ borderColor: appearance.color }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 bg-[#1b2b33] text-2xl shadow-sm"
        >
          {appearance.icon}
        </span>
        <input id="workspace-settings-name" autoFocus value={name} onChange={e => setName(e.target.value)}
          placeholder="Назва простору..."
          className="h-11 min-w-0 flex-1 rounded-xl border border-[#4b636d] bg-[#1b2b33] px-3 text-white outline-none focus:border-teal-400" />
      </div>
      <p className="mb-2 text-sm text-slate-300">Робочий колір</p>
      <div className="flex flex-wrap gap-2">{colors.map(color => {
        const isActive = slot === null && appearance.color.toLowerCase() === color.toLowerCase();
        return <button type="button" key={color} aria-label={'Колір ' + color}
          aria-pressed={isActive} onClick={() => { setAppearance({ ...appearance, color }); setSlot(null); }}
          style={{ backgroundColor: color }} className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-transform aria-pressed:scale-110 aria-pressed:ring-2 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-[#263940]">
          {isActive && <Check className="h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />}</button>;
      })}</div>
      <p className="mb-2 mt-4 text-sm text-slate-300">Власна палітра</p>
      <div className="flex flex-wrap gap-2">{custom.map((color, i) => {
        const isActive = slot === i;
        return <button type="button" key={i} aria-label={'Власний колір ' + (i + 1)}
          aria-pressed={isActive}
          onClick={() => { setSlot(i); setAppearance({ ...appearance, color }); }}
          style={{ backgroundColor: color }} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-white transition-transform aria-pressed:scale-110 aria-pressed:border-transparent aria-pressed:ring-2 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-[#263940]">
          {isActive && <Check className="h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />}</button>;
      })}</div>
      {slot !== null && <label className="mt-3 flex items-center gap-2 text-sm text-slate-300">Змінити колір
        <input type="color" value={custom[slot]} onChange={e => {
          const next = [...custom]; next[slot] = e.target.value;
          setAppearance({ ...appearance, color: e.target.value, customColors: next });
        }} className="h-9 w-12 cursor-pointer rounded-lg border border-[#4b636d] bg-[#1b2b33] p-1" /></label>}
      <p className="mb-2 mt-4 text-sm text-slate-300">Іконка (повний каталог)</p>
      <div className="max-w-full overflow-hidden rounded-xl border border-white/15">
        <EmojiPicker
          width="100%"
          height={310}
          theme={Theme.DARK}
          emojiStyle={EmojiStyle.NATIVE}
          lazyLoadEmojis
          skinTonesDisabled
          searchPlaceholder="Пошук емодзі (англ.)..."
          previewConfig={{ showPreview: false }}
          categories={PICKER_CATEGORIES}
          onEmojiClick={e => setAppearance(prev => ({ ...prev, icon: e.emoji }))}
        />
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={() => setEditing(null)} className="rounded-lg px-3 py-2 text-sm text-slate-300">Назад</button>
        <button disabled={!name.trim() || busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Зберегти</button>
      </div>
    </form> : <>
      <div className="space-y-2">{props.workspaces.map(ws => <div key={ws.id} style={{ '--row-color': ws.appearance?.color ?? defaultAppearance.color } as CSSProperties}
        data-selected={ws.id === props.selectedId}
        onClick={event => {
          if (event.target instanceof Element && !event.target.closest('button')) {
            props.onSelect(ws.id); props.onClose();
          }
        }}
        className="workspace-list-row flex items-center gap-1 rounded-xl border">
        <button type="button" onClick={() => { props.onSelect(ws.id); props.onClose(); }}
          aria-pressed={ws.id === props.selectedId}
          className="workspace-select flex min-w-0 flex-1 items-center gap-2 text-left text-sm text-white">
          <span style={{ color: ws.appearance?.color }}>{ws.appearance?.icon ?? '🗂️'}</span><span className="min-w-0 flex-1 truncate">{ws.name}</span>
          {ws.id === props.selectedId && <Check className="workspace-row-action h-4 w-4 shrink-0" />}</button>
        <button type="button" aria-label={'Спільний доступ: ' + ws.name} onClick={() => props.onShare(ws.id)} className="workspace-row-action rounded-lg p-2"><Users className="h-4 w-4" /></button>
        <button type="button" aria-label={'Редагувати: ' + ws.name} onClick={() => start(ws)} className="workspace-row-action rounded-lg p-2"><Pencil className="h-4 w-4" /></button>
        {(!props.userId || ws.userId === props.userId)
          ? <button type="button" aria-label={'Видалити: ' + ws.name} onClick={() => props.onDelete(ws.id)} className="p-2 text-rose-300"><Trash2 className="h-4 w-4" /></button>
          : <button type="button" aria-label={'Вийти: ' + ws.name} onClick={() => props.onLeave(ws.id)} className="workspace-row-action rounded-lg p-2"><LogOut className="h-4 w-4" /></button>}
      </div>)}</div>
      <button type="button" onClick={() => start()} className="mt-4 flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white"><Plus className="h-4 w-4" />Новий простір</button>
    </>}
  </Modal>;
}
