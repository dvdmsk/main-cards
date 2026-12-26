import type { MouseEvent } from 'react';

/** Keep controls inside a task row independent from opening its details. */
export function isTaskRowClick(event: MouseEvent<HTMLElement>): boolean {
  if (event.defaultPrevented || !(event.target instanceof Element)) return false;
  if (event.target.closest('button, a, input, select, textarea, summary, [role="button"], [role="menu"], [contenteditable="true"]')) return false;
  const selection = window.getSelection();
  return !selection || selection.isCollapsed || !event.currentTarget.contains(selection.anchorNode);
}
