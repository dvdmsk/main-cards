import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export function StyledSelect({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={`relative inline-flex min-w-0 ${className}`}>
      <select {...props}
        className="h-9 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-[#343d50] bg-[#10141d] py-1 pl-2.5 pr-8 text-xs font-medium text-slate-200 outline-none transition-colors hover:border-indigo-500/60 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50">
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-300" />
    </span>
  );
}
