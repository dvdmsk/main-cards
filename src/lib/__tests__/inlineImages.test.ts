import { describe, expect, it } from 'vitest';
import { imageReference, rawImageOffset, updateVisibleImageText, visibleImageText } from '../inlineImages';

describe('image markers in the editor', () => {
  const ref = imageReference({ id: 'abc', dataUrl: 'data:image/png;base64,AA', name: 'Photo' });
  it('shows a marker and maps both sides of it', () => {
    const raw = 'Hello' + ref + ' world';
    expect(visibleImageText(raw)).toBe('Hello▧ world');
    expect(rawImageOffset(raw, 5)).toBe(5);
    expect(rawImageOffset(raw, 6)).toBe(5 + ref.length);
    expect(rawImageOffset(raw, 8)).toBe(7 + ref.length);
  });
  it('preserves references while typing around markers and removes them when deleted', () => {
    const raw = 'Hello' + ref + ' world';
    expect(updateVisibleImageText(raw, 'Hello▧ brave world')).toBe('Hello' + ref + ' brave world');
    expect(updateVisibleImageText(raw, 'Hello world')).toBe('Hello world');
    expect(updateVisibleImageText(raw, 'Hello!▧ world')).toBe('Hello!' + ref + ' world');
  });
});
