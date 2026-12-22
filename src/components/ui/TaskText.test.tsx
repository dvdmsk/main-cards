import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TaskText, taskTextParts } from './TaskText';

describe('TaskText', () => {
  it('opens web links separately and preserves surrounding punctuation', () => {
    render(<TaskText text="Дивись https://example.com/page, потім [документ](https://example.org)." />);
    expect(screen.getByRole('link', { name: 'https://example.com/page' })).toHaveAttribute('href', 'https://example.com/page');
    const link = screen.getByRole('link', { name: 'документ' });
    expect(link).toHaveAttribute('href', 'https://example.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText(/потім/)).toHaveTextContent(', потім');
  });

  it('keeps balanced URL parentheses and ignores unsafe schemes', () => {
    const parts = taskTextParts('(https://example.org/a(b)) javascript:alert(1)');
    expect(parts.find(part => part.href)?.href).toBe('https://example.org/a(b)');
    expect(parts.filter(part => part.href)).toHaveLength(1);
    expect(parts.map(part => part.text).join('')).toBe('(https://example.org/a(b)) javascript:alert(1)');
  });
});
