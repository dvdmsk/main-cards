import { useState, type CSSProperties } from 'react';
import EmojiPicker from 'emoji-picker-react';
import { Check, Pencil, Plus, Settings2, Trash2, Users, X, LogOut } from 'lucide-react';
import type { Workspace, WorkspaceAppearance } from '../../types/card';
import { Modal } from '../ui/Modal';

const colors = ['#14a890', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#eab308', '#4ade80', '#94a3b8'];
const icons = '🏠 💼 📚 🎯 🧠 💡 🚀 🗂️ 📝 📌 📅 🌱 🌍 ⭐ 🔥 🎨 🎵 💻 🛠️ 🔬 🧪 📈 💰 🛒 ❤️ 👥 🏫 ✈️ 🏋️ 🍀 🌙 ☀️ 🔔 📷 🎮 🐈 🐕 🦊 🐼 🦋 🌸 🌊 🏔️ ⚡ 🔑 🧩 📦 🗺️ 🧭 🏆 🎓'.split(' ');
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
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
    setEmojiOpen(false);
    setError('');
  };
  const custom = Array.from({ length: 8 }, (_, i) => appearance.customColors?.[i] ?? colors[i]);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const value = { ...appearance, customColors: custom };
      if (editing === 'new') await props.onCreate(name.trim(), value);
      else if (editing) await props.onSave(editing, name.trim(), value);
      setEditing(null);
    } catch (cause) {
      console.error('Workspace save failed:', cause);
      setError('Не вдалося зберегти робочий простір. Спробуй ще раз.');
    }
    finally { setBusy(false); }
  };
  return <Modal ariaLabel="Робочі простори" onClose={props.onClose} zIndexClass="z-[110]"
    panelClassName="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-white"><Settings2 className="h-5 w-5" />
        {editing === 'new' ? 'Новий робочий простір' : editing ? 'Налаштування простору' : 'Робочі простори'}</h2>
      <button type="button" aria-label="Закрити" onClick={props.onClose} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><X className="h-5 w-5" /></button>
    </div>
    {editing ? <form onSubmit={e => { e.preventDefault(); void save(); }}>
      <label className="mb-1 block text-sm text-slate-300" htmlFor="workspace-settings-name">Назва</label>
      <input id="workspace-settings-name" autoFocus value={name} onChange={e => setName(e.target.value)}
        className="mb-4 w-full rounded-xl border border-[#4b636d] bg-[#1b2b33] px-3 py-2.5 text-white outline-none focus:border-teal-400" />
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
      <p className="mb-2 mt-4 text-sm text-slate-300">Іконка</p>
      <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto rounded-xl bg-[#1b2b33] p-2">
        {icons.map(icon => <button type="button" key={icon} aria-label={'Іконка ' + icon} aria-pressed={appearance.icon === icon}
          onClick={() => setAppearance({ ...appearance, icon })}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-xl hover:bg-white/10 aria-pressed:bg-white/15">{icon}</button>)}
      </div>
      <button type="button" onClick={() => setEmojiOpen(!emojiOpen)} className="mt-2 text-sm text-teal-300">Більше емодзі</button>
      {emojiOpen && <div className="mt-2 max-w-full overflow-hidden"><EmojiPicker width="100%" height={280}
        onEmojiClick={e => { setAppearance({ ...appearance, icon: e.emoji }); setEmojiOpen(false); }} /></div>}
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
