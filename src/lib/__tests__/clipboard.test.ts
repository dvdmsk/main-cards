import { describe, expect, it } from 'vitest';
import {
  extractTitle,
  formatShortTimestamp,
  formatTimestamp,
  parsePastedPayload,
  sanitizeHtml,
  stripMarkdownPreview,
} from '../clipboard';

describe('clipboard utilities', () => {
  it('extracts and truncates title from first non-empty markdown line', () => {
    expect(extractTitle('\n\n# **Hello World**')).toBe('Hello World');
    expect(extractTitle('', 'Fallback')).toBe('Fallback');
    const longTitle = 'A'.repeat(80);
    expect(extractTitle(longTitle)).toBe(`${'A'.repeat(61)}...`);
  });

  it('sanitizes dangerous HTML tags and attributes', () => {
    const clean = sanitizeHtml('<p onclick="alert(1)">Safe</p><script>evil()</script>');
    expect(clean).toContain('<p>Safe</p>');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
  });

  it('parses HTML clipboard payload into sanitized HTML and markdown', () => {
    const parsed = parsePastedPayload('<h2>Heading</h2><p>Body text</p>', 'Heading Body text');
    expect(parsed.title).toBe('Heading');
    expect(parsed.contentMarkdown).toContain('## Heading');
    expect(parsed.contentMarkdown).toContain('Body text');
    expect(parsed.contentHtml).toContain('<h2>Heading</h2>');
  });

  it('parses plain text payload when HTML is empty', () => {
    const parsed = parsePastedPayload('', 'First line\nSecond line');
    expect(parsed.title).toBe('First line');
    expect(parsed.contentMarkdown).toBe('First line\nSecond line');
    expect(parsed.contentHtml).toBe('');
  });

  it('strips markdown formatting for card preview', () => {
    expect(stripMarkdownPreview('')).toBe('Порожня карточка');
    expect(stripMarkdownPreview('## Title\n[Link](https://example.com) ```js\ncode\n```')).toBe(
      'Title Link [код]',
    );
  });

  it('formats timestamps and handles invalid ISO strings', () => {
    expect(formatTimestamp('invalid')).toBe('');
    expect(formatShortTimestamp('invalid')).toBe('');
    const iso = '2026-03-05T09:07:00.000Z';
    expect(formatTimestamp(iso)).toMatch(/^\d{2}\.\d{2}\.2026 • \d{2}:\d{2}$/);
    expect(formatShortTimestamp(iso)).toMatch(/^\d{2}\.\d{2} • \d{2}:\d{2}$/);
  });
});
