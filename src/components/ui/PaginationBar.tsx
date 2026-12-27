import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function PaginationBar({ page, totalPages, onChange }: PaginationBarProps) {
  if (totalPages <= 1) return null;
  const items = getPageNumbers(page, totalPages);

  return (
    <nav aria-label="Сторінки" className="pagination-bar inline-flex max-w-full items-center gap-0.5 rounded-full border p-1 sm:gap-1">
      <button
        type="button"
        aria-label="Попередня сторінка"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="pagination-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-200 disabled:opacity-35 sm:h-8 sm:w-8"
      >
        <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </button>
      {items.map((item, idx) =>
        item === 'ellipsis' ? (
          <span key={`e-${idx}`} className="px-0.5 text-xs text-slate-300 sm:px-1">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={`Сторінка ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
            className={`pagination-btn flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold transition-colors sm:h-8 sm:min-w-8 sm:px-2 ${
              item === page ? 'pagination-btn-active text-white' : 'text-slate-200'
            }`}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Наступна сторінка"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="pagination-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-200 disabled:opacity-35 sm:h-8 sm:w-8"
      >
        <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </button>
    </nav>
  );
}
