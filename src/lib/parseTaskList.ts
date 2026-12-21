export function parseTaskList(text: string, html = ''): string[] {
  if (html && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('li')).map(node => {
      const copy = node.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('ul, ol').forEach(child => child.remove());
      return (copy.textContent ?? '').trim();
    }).filter(Boolean);
    if (items.length) return items;
  }
  return text.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^\s*(?:[-*+•▪◦‣–]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.+?)\s*$/);
    return match?.[1] ? [match[1]] : [];
  });
}
