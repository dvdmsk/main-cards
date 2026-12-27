import { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { ColorSpectrum } from './ColorSpectrum';
import { readJsonStorage, writeJsonStorage } from '../../lib/storage';

const STANDARD = ['#5ddbc3', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#facc15', '#4ade80', '#94a3b8'];
const INITIAL_CUSTOM = ['#14b8a6', '#38bdf8', '#818cf8', '#e879f9', '#fb7185', '#f59e0b', '#84cc16', '#64748b'];
const STORAGE_KEY = 'mindcards_custom_note_colors_v1';
const validColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function loadColors(): string[] {
  const saved = readJsonStorage<unknown>(STORAGE_KEY, () => INITIAL_CUSTOM);
  return INITIAL_CUSTOM.map((fallback, index) => Array.isArray(saved) && validColor(saved[index]) ? saved[index] : fallback);
}

export function NoteColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const [custom, setCustom] = useState(loadColors);
  const [slot, setSlot] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const open = (index: number) => { setSlot(index); setDraft(custom[index]); };
  const swatch = (value: string, index: number, isCustom = false) => {
    const active = color.toLowerCase() === value.toLowerCase();
    return (
      <button key={index} type="button" aria-label={isCustom ? 'Редагувати власний колір ' + (index + 1) : 'Колір ' + value}
        aria-pressed={active}
        onClick={() => { onChange(value); if (isCustom) open(index); else setSlot(null); }}
        style={{ backgroundColor: value }}
        className={'inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform duration-150 ' + (active ? 'scale-110 border-white ring-2 ring-white ring-offset-2 ring-offset-[#122026] shadow-[0_0_12px_rgba(255,255,255,0.45)]' : 'border-white/20 hover:scale-105')}>
        {active && <Check className="h-4 w-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" strokeWidth={3} />}
      </button>
    );
  };
  return <div className="space-y-2">
    <p className="text-sm text-slate-300">Колір нотатки</p>
    <div className="flex flex-wrap gap-2" aria-label="Стандартні кольори">{STANDARD.map((value, index) => swatch(value, index))}</div>
    <div className="flex items-center justify-between gap-2 pt-1">
      <p className="text-xs text-slate-400">Власна палітра</p>
      <button type="button" onClick={() => open(slot ?? 0)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#4b636d] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10">
        <Palette className="h-4 w-4" /> Обрати колір
      </button>
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Власні кольори">{custom.map((value, index) => swatch(value, index, true))}</div>
    {slot !== null && <div className="space-y-2 rounded-xl border border-[#4b636d] bg-[#1b2b33] p-3">
      <p className="text-xs text-slate-300">Власний колір {slot + 1}</p>
      <ColorSpectrum key={slot} value={draft} onChange={setDraft} />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={() => setSlot(null)} className="text-xs text-slate-300">Скасувати</button>
        <button type="button" disabled={!validColor(draft)} onClick={() => {
          if (!validColor(draft)) return;
          const next = custom.map((value, index) => index === slot ? draft.toLowerCase() : value);
          setCustom(next); writeJsonStorage(STORAGE_KEY, next); onChange(draft.toLowerCase()); setSlot(null);
        }} className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs text-white">Застосувати</button>
      </div>
    </div>}
    {color && <button type="button" className="text-xs text-slate-400 hover:text-white" onClick={() => { onChange(''); setSlot(null); }}>За замовчуванням</button>}
  </div>;
}
