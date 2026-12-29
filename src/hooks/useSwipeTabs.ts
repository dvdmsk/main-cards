import { useRef, type TouchEvent } from 'react';

interface UseSwipeTabsOptions<T extends string> {
  items: readonly T[];
  active: T;
  onChange: (next: T) => void;
  edgePx?: number;
  thresholdPx?: number;
}

function hasHorizontalScroll(target: EventTarget | null, stopAt: Element | null): boolean {
  let node = target instanceof Element ? target : null;
  while (node && node !== stopAt) {
    if (node.scrollWidth > node.clientWidth + 4) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Returns touch handlers that switch tabs on deliberate horizontal swipes
 * without fighting left-edge back navigation, form inputs, or horizontal scrollers.
 */
export function useSwipeTabs<T extends string>({
  items,
  active,
  onChange,
  edgePx = 44,
  thresholdPx = 65,
}: UseSwipeTabsOptions<T>) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (event.touches.length !== 1) {
      startRef.current = null;
      return;
    }
    const touch = event.touches[0];
    if (touch.clientX <= edgePx) {
      startRef.current = null;
      return;
    }
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, pre, iframe, .mind-graph, [aria-label="Перетягнути задачу"]')
    ) {
      startRef.current = null;
      return;
    }
    if (hasHorizontalScroll(target, event.currentTarget)) {
      startRef.current = null;
      return;
    }
    startRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = Math.abs(touch.clientY - start.y);
    if (Math.abs(dx) < thresholdPx || Math.abs(dx) <= dy * 1.6) return;
    const currentIdx = items.indexOf(active);
    if (currentIdx === -1) return;
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx >= 0 && nextIdx < items.length) {
      onChange(items[nextIdx]);
    }
  };

  return { onTouchStart, onTouchEnd };
}
