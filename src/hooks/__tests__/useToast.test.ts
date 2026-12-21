import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToast } from '../useToast';

describe('useToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows toast and clears it after timeout', () => {
    const { result } = renderHook(() => useToast(2000));
    expect(result.current.toast).toBeNull();

    act(() => {
      result.current.showToast('Збережено');
    });
    expect(result.current.toast).toBe('Збережено');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.toast).toBeNull();
  });

  it('resets timeout when a new toast is shown before the previous expires', () => {
    const { result } = renderHook(() => useToast(2000));

    act(() => {
      result.current.showToast('Перше');
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    act(() => {
      result.current.showToast('Друге');
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(result.current.toast).toBe('Друге');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.toast).toBeNull();
  });
});
