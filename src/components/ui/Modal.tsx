import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useDismissable } from '../../hooks/useDismissable';
import { useSwipeBack } from '../../hooks/useSwipeBack';
import { useBackLayer } from '../../hooks/useBackStack';

interface ModalProps {
  open?: boolean;
  onClose: () => void;
  onBack?: () => void;
  ariaLabel: string;
  role?: 'dialog' | 'alertdialog';
  zIndexClass?: string;
  backdropClassName?: string;
  panelClassName?: string;
  accentColor?: string | null;
  children: ReactNode;
}

const EXIT_MS = 180;

/**
 * Shared accessible modal overlay with smooth open/close animations.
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
  onBack,
  children,
}: ModalProps) {
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const requestClose = useCallback(() => {
    if (closing) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    setClosing(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onClose();
    }, EXIT_MS);
  }, [closing, onClose]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    if (open) setClosing(false);
  }, [open]);

  const handleBackOrClose = onBack ?? requestClose;
  useDismissable({ open, onDismiss: handleBackOrClose });
  useSwipeBack({ enabled: open && !closing, onBack: handleBackOrClose });
  useBackLayer(open && !closing, handleBackOrClose);

  if (!open) return null;

  return createPortal(
    <div
      className={`${closing ? 'animate-backdrop-out' : 'animate-backdrop-in'} fixed inset-0 ${zIndexClass} flex items-center justify-center ${backdropClassName}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        role={role}
        aria-modal="true"
        aria-label={ariaLabel}
        className={`${closing ? 'animate-modal-out' : 'animate-modal-in'} ${panelClassName} ${accentColor && /^#[0-9a-f]{6}$/i.test(accentColor) ? 'note-theme' : ''}`}
        style={
          accentColor && /^#[0-9a-f]{6}$/i.test(accentColor)
            ? ({
                '--note-color': accentColor,
                '--ui-accent': accentColor,
                '--workspace-color': accentColor,
              } as CSSProperties)
            : undefined
        }
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
