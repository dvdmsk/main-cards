import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { Modal } from '../ui/Modal';

export function InstallAppHelp({ open, onClose, isAppleMobile }: {
  open: boolean; onClose: () => void; isAppleMobile: boolean;
}) {
  if (!open) return null;
  const android = /Android/i.test(navigator.userAgent);
  return createPortal(
    <Modal onClose={onClose} ariaLabel="Встановлення MindCards" zIndexClass="z-[120]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <Download className="h-5 w-5 text-indigo-400" /> Встановити MindCards
        </h2>
        <button type="button" onClick={onClose} aria-label="Закрити" className="rounded-lg p-2 text-slate-400 hover:bg-[#39545a]">
          <X className="h-4 w-4" />
        </button>
      </div>
      {isAppleMobile ? (
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
          <li>Відкрий MindCards у Safari.</li>
          <li>Натисни «Поділитися».</li>
          <li>Обери «На екран “Початок”» і натисни «Додати».</li>
        </ol>
      ) : android ? (
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
          <li>Відкрий MindCards у Chrome через HTTPS.</li>
          <li>У меню ⋮ обери «Встановити застосунок» або «Додати на головний екран» і підтвердь встановлення.</li>
          <li>Якщо старий ярлик відкриває Chrome, видали його з головного екрана та встанови MindCards заново.</li>
        </ol>
      ) : (
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
          <li>У Chrome або Edge відкрий меню браузера.</li>
          <li>Обери встановлення MindCards як застосунку, якщо браузер пропонує цей пункт.</li>
        </ol>
      )}
      <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500">
        Зрозуміло
      </button>
    </Modal>, document.body,
  );
}
