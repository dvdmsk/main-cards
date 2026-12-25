import { Fragment } from 'react';
import { plainTaskText } from '../../lib/parseTaskList';

// Only web URLs become links. React escapes all remaining text.
export function taskTextParts(text: string) {
  const value = text;
  const pattern = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/gi;
  const parts: { text: string; href?: string }[] = [];
  let end = 0;
  for (const match of value.matchAll(pattern)) {
    const start = match.index!;
    if (start > end) parts.push({ text: plainTaskText(value.slice(end, start)) });
    const raw = match[2] ?? match[3];
    let url = raw;
    if (!match[2]) {
      url = url.replace(/[.,;:!?]+$/, '');
      while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1);
    }
    const href = /^www\./i.test(url) ? 'https://' + url : url;
    try {
      const parsed = new URL(href);
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error('Invalid URL');
      parts.push({ text: match[1] ? plainTaskText(match[1]) : url, href });
      if (!match[2] && raw.length > url.length) parts.push({ text: raw.slice(url.length) });
    } catch {
      parts.push({ text: match[0] });
    }
    end = start + match[0].length;
  }
  if (end < value.length) parts.push({ text: plainTaskText(value.slice(end)) });
  return parts;
}

export function TaskText({ text }: { text: string }) {
  return <>{taskTextParts(text).map((part, index) => part.href
    ? <a key={index} href={part.href} target="_blank" rel="noopener noreferrer"
        className="break-all text-teal-300 underline decoration-teal-400/50 underline-offset-2 hover:text-teal-200">{part.text}</a>
    : <Fragment key={index}>{part.text}</Fragment>)}</>;
}
