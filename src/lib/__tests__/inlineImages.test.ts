import { describe, expect, it } from 'vitest';
import { imageReference, insertImageReference, removeImageReferences } from '../inlineImages';

describe('inline images', () => {
  const image = { id: 'abc', name: 'photo', dataUrl: 'data:image/png;base64,AA' };
  it('inserts a reference without duplicating image data', () => {
    const text = insertImageReference('before after', image, 7);
    expect(text).toBe('before ![photo](#card-image-abc)after');
    expect(text).not.toContain('base64');
    expect(removeImageReferences(text, image.id)).toBe('before after');
    expect(imageReference(image)).toBe('![photo](#card-image-abc)');
  });
});
