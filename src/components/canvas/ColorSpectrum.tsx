import { useState, type PointerEvent } from 'react';
import { hexToHsv, hsvToHex, isHexColor, type HsvColor } from '../../lib/color';

export function ColorSpectrum({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [hsv, setHsv] = useState(() => hexToHsv(isHexColor(value) ? value : '#5ddbc3'));
  const [hex, setHex] = useState(value);
  const update = (next: HsvColor) => {
    setHsv(next);
    const color = hsvToHex(next);
    setHex(color); onChange(color);
  };
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    update({ ...hsv, s: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      v: 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) });
  };
  return <div className="space-y-2">
    <div aria-label="Поле вибору насиченості й яскравості"
      className="relative h-32 touch-none cursor-crosshair overflow-hidden rounded-lg"
      style={{ background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, hsl(${hsv.h} 100% 50%))` }}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pick(event); }}
      onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event); }}>
      <span className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
        style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv) }} />
    </div>
    <label className="block text-xs text-slate-300">Відтінок
      <input type="range" min="0" max="359" value={Math.round(hsv.h)} onChange={event => update({ ...hsv, h: Number(event.target.value) })}
        className="note-hue-slider mt-1 block w-full cursor-pointer" />
    </label>
    <div className="flex items-center gap-2">
      <span className="h-8 w-8 shrink-0 rounded-lg border border-white/20" style={{ background: hsvToHex(hsv) }} />
      <input aria-label="HEX кольору" value={hex} maxLength={7} onChange={event => {
        const next = event.target.value;
        setHex(next);
        onChange(next);
        if (isHexColor(next)) setHsv(hexToHsv(next));
      }} className="min-w-0 flex-1 rounded-lg border border-[#4b636d] bg-[#203139] px-2 py-1.5 text-sm text-white" />
    </div>
    {!isHexColor(hex) && <p role="alert" className="text-xs text-rose-300">Введи колір у форматі #RRGGBB.</p>}
  </div>;
}
