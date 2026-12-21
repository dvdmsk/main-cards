// Remove paired Markdown emphasis from task labels while preserving code spans
// and literal asterisks such as multiplication or wildcard patterns.
export function plainTaskText(text: string): string {
  return text.split(/(`[^`]*`)/g).map((part, index) => {
    if (index % 2) return part;
    return part
      .replace(/\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*/g, '$1')
      .replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2')
      .replace(/(?<![\p{L}\p{N}*\\])\*(?!\*)(?=\S)(.+?)(?<=\S)\*(?![\p{L}\p{N}*])/gu, '$1')
      .replace(/(?<![\p{L}\p{N}_\\])_(?!_)(?=\S)(.+?)(?<=\S)_(?![\p{L}\p{N}_])/gu, '$1');
  }).join('');
}

export function parseTaskList(text: string, html = ''): string[] {
  if (html && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('li')).map(node => {
      const copy = node.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('ul, ol').forEach(child => child.remove());
      return plainTaskText((copy.textContent ?? '').trim());
    }).filter(Boolean);
    if (items.length) return items;
  }
  const items: string[] = [];
  let fence: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:>\s*)+/, '').trim();
    const fenceMatch = line.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fenceMatch[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;
    // AI responses often decorate the marker itself with Markdown emphasis.
    const normalized = plainTaskText(line.replace(/^#{1,6}\s+/, ''));
    const match = normalized.match(
      /^(?:[-*+•▪▫◦‣⁃●○–—✓✔☐☑✅①-⑳❶-❿]|\[[ xX]\]|\p{Nd}+(?:\.\p{Nd}+)*[.)]|\(\p{Nd}+\)|[a-zа-яіїєґ][.)]|[ivxlcdm]+[.)]|[Ⅰ-Ⅿⅰ-ⅿ]+[.)]|\([a-zа-яіїєґ]\))\s+(?:\[[ xX]\]\s*)?(.+)$/iu,
    );
    if (match?.[1]) items.push(plainTaskText(match[1]).trim());
  }
  return items;
}
