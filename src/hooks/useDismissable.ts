import { useEffect, type RefObject } from 'react';

interface UseDismissableOptions {
  open: boolean;
  onDismiss: () => void;
  containerRef?: RefObject<HTMLElement | null>;
  ignoreSelector?: string;
}

/**
 * Calls `onDismiss` on Escape key press or pointerdown outside `containerRef`.
 */
export function useDismissable({
  open,
  onDismiss,
  containerRef,
  ignoreSelector,
}: UseDismissableOptions) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (ignoreSelector && event.target instanceof Element && event.target.closest(ignoreSelector)) {
        return;
      }
      if (containerRef && !containerRef.current?.contains(event.target as Node)) {
        onDismiss();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    if (containerRef) document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      if (containerRef) document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onDismiss, containerRef, ignoreSelector]);
}
