import { describe, expect, it } from 'vitest';
import { IMAGE_EDITOR_MARKER, imageReference, rawImageOffset, updateVisibleImageText, visibleImageText } from '../inlineImages';

describe('image markers in the editor', () => {
  const ref = imageReference({ id: 'abc', dataUrl: 'data:image/png;base64,AA', name: 'Photo' });
  it('shows a marker and maps both sides of it', () => {
    const raw = 'Hello' + ref + ' world';
    expect(visibleImageText(raw)).toBe(`Hello${IMAGE_EDITOR_MARKER} world`);
    expect(rawImageOffset(raw, 5)).toBe(5);
    expect(rawImageOffset(raw, 5 + IMAGE_EDITOR_MARKER.length)).toBe(5 + ref.length);
    expect(rawImageOffset(raw, 7 + IMAGE_EDITOR_MARKER.length)).toBe(7 + ref.length);
  });
  it('preserves references while typing around markers and removes them when deleted', () => {
    const raw = 'Hello' + ref + ' world';
    expect(updateVisibleImageText(raw, `Hello${IMAGE_EDITOR_MARKER} brave world`)).toBe('Hello' + ref + ' brave world');
    expect(updateVisibleImageText(raw, 'Hello world')).toBe('Hello world');
    expect(updateVisibleImageText(raw, `Hello!${IMAGE_EDITOR_MARKER} world`)).toBe('Hello!' + ref + ' world');
  });
});
