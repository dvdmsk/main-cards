import { useEffect, useRef } from 'react';

interface UseSwipeBackOptions {
  enabled: boolean;
  onBack: () => void;
  edgePx?: number;
  thresholdPx?: number;
}

/**
 * Triggers `onBack` on a deliberate horizontal swipe starting from the left edge.
 * Avoids conflicts with vertical scrolling, text selection, and canvas panning.
 */
export function useSwipeBack({
  enabled,
  onBack,
  edgePx = 44,
  thresholdPx = 75,
}: UseSwipeBackOptions) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let indicator: HTMLDivElement | null = null;

    const removeIndicator = () => {
      if (indicator) {
        indicator.remove();
        indicator = null;
      }
    };

    const ensureIndicator = (y: number) => {
      if (indicator) return indicator;
      const el = document.createElement('div');
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = [
        'position:fixed',
        'left:0',
        `top:${Math.max(48, Math.min(window.innerHeight - 48, y)) - 22}px`,
        'z-index:9999',
        'width:44px',
        'height:44px',
        'border-radius:0 9999px 9999px 0',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'background:rgba(20,168,144,0.32)',
        'border:1px solid rgba(94,234,212,0.55)',
        'border-left:0',
        'backdrop-filter:blur(10px)',
        'color:#e6fffb',
        'font-size:20px',
        'font-weight:600',
        'pointer-events:none',
        'transform:translateX(-44px)',
        'transition:transform 60ms linear,opacity 120ms ease',
        'box-shadow:0 4px 20px rgba(0,0,0,0.35)',
      ].join(';');
      el.textContent = '‹';
      document.body.appendChild(el);
      indicator = el;
      return el;
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        tracking = false;
        removeIndicator();
        return;
      }
      const touch = event.touches[0];
      if (touch.clientX > edgePx) {
        tracking = false;
        return;
      }
      startX = touch.clientX;
      startY = touch.clientY;
      tracking = true;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - startX;
      const dy = Math.abs(touch.clientY - startY);
      if (dy > 60 && dy > dx) {
        tracking = false;
        removeIndicator();
        return;
      }
      if (dx > 12) {
        const el = ensureIndicator(touch.clientY);
        const progress = Math.min(1, dx / thresholdPx);
        el.style.transform = `translateX(${Math.round(-44 + progress * 44)}px)`;
        el.style.background = progress >= 1 ? 'rgba(20,168,144,0.62)' : 'rgba(20,168,144,0.32)';
      }
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const touch = event.changedTouches[0];
      removeIndicator();
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = Math.abs(touch.clientY - startY);
      if (dx >= thresholdPx && dx > dy * 1.5) {
        onBackRef.current();
      }
    };

    const onTouchCancel = () => {
      tracking = false;
      removeIndicator();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      removeIndicator();
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [enabled, edgePx, thresholdPx]);
}
