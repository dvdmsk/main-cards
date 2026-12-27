/**
 * Detects whether note text is a self-contained HTML (+ optional CSS) snippet
 * that should be offered as a sandboxed mini-page preview.
 */
export function isHtmlDocument(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) return true;
  if (/^<style[\s>]/i.test(trimmed) && /<(div|section|main|header|table|article|body)[\s>]/i.test(trimmed)) return true;
  return /<style[\s>][\s\S]*<\/style>/i.test(trimmed) && /<(div|section|main|header|table|article|h[1-6]|p)[\s>]/i.test(trimmed);
}
