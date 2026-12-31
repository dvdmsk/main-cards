import { useEffect, useRef } from 'react';

interface StackEntry {
  id: number;
  onBack: () => void;
}

let nextId = 1;
let listenerAttached = false;
let suppressCount = 0;
const stack: StackEntry[] = [];

function handlePopState() {
  if (suppressCount > 0) {
    suppressCount -= 1;
    return;
  }
  const top = stack.pop();
  if (top) {
    top.onBack();
  }
}

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('popstate', handlePopState);
  listenerAttached = true;
}

/**
 * Registers a modal/overlay layer in the browser history stack so Android's
 * hardware Back button closes only the topmost layer instead of exiting the PWA.
 */
export function useBackLayer(enabled: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    ensureListener();

    const id = nextId++;
    const entry: StackEntry = { id, onBack: () => onBackRef.current() };
    stack.push(entry);

    try {
      window.history.pushState({ ...(window.history.state ?? {}), __mcBackId: id }, '');
    } catch {
      // Ignore history restrictions in sandboxed environments
    }

    return () => {
      const idx = stack.indexOf(entry);
      if (idx !== -1) {
        stack.splice(idx, 1);
        // Defer history.back() by a macrotask so React StrictMode remounts or rapid
        // layer switches don't trigger a spurious popstate that desyncs the stack.
        setTimeout(() => {
          try {
            if (window.history.state?.__mcBackId === id) {
              suppressCount += 1;
              window.history.back();
            }
          } catch {
            suppressCount = Math.max(0, suppressCount - 1);
          }
        }, 0);
      }
    };
  }, [enabled]);
}
