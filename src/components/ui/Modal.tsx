import type { ReactNode, CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useDismissable } from '../../hooks/useDismissable';

interface ModalProps {
  open?: boolean;
  onClose: () => void;
  ariaLabel: string;
  role?: 'dialog' | 'alertdialog';
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  accentColor?: string | null;
  children: ReactNode;
}

/**
 * Shared accessible modal overlay with Escape key and backdrop click dismissal.
 */
export function Modal({
  open = true,
  onClose,
  ariaLabel,
  role = 'dialog',
  zIndexClass = 'z-50',
  backdropClassName = 'bg-black/45 p-4',
  panelClassName = 'w-full max-w-sm rounded-2xl border border-[#4b636d] bg-[#263940] p-5 shadow-2xl',
  accentColor,
  children,
}: ModalProps) {
  useDismissable({ open, onDismiss: onClose });

  if (!open) return null;

  return createPortal(
    <div
      className={`animate-backdrop-in fixed inset-0 ${zIndexClass} flex items-center justify-center ${backdropClassName}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role={role}
        aria-modal="true"
        aria-label={ariaLabel}
        className={`animate-modal-in ${panelClassName} ${accentColor && /^#[0-9a-f]{6}$/i.test(accentColor) ? 'note-theme' : ''}`}
        style={accentColor && /^#[0-9a-f]{6}$/i.test(accentColor) ? { '--note-color': accentColor } as CSSProperties : undefined}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
