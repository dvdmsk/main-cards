import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, isHexColor } from './color';

describe('color palette', () => {
  it('round trips representative colors', () => {
    for (const hex of ['#000000', '#ffffff', '#f472b6', '#60a5fa', '#00ff00', '#64748b']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });
  it('validates full hex colors', () => {
    expect(isHexColor('#abc')).toBe(false);
    expect(isHexColor('#60a5fa')).toBe(true);
  });
});
