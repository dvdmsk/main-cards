import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface MenuAction {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
}

interface ActionMenuProps {
  actions: MenuAction[];
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  label: string;
  showButton?: boolean;
  buttonClassName?: string;
  triggerIcon?: ReactNode;
  onSurfaceClick?: () => void;
  disableTouchContextMenu?: boolean;
}

export function ActionMenu({
  actions,
  children,
  className,
  style,
  label,
  showButton = true,
  buttonClassName,
  triggerIcon,
  onSurfaceClick,
  disableTouchContextMenu = false,
}: ActionMenuProps) {
  const [position, setPosition] = useState<{ x: number; y: number; above?: number; noteColor?: string } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const open = (x: number, y: number, above?: number, sourceEl?: Element | null) => {
    const noteColor = sourceEl ? (getComputedStyle(sourceEl).getPropertyValue('--note-color').trim() || undefined) : undefined;
    setPosition({ x, y, above, noteColor });
  };

  useLayoutEffect(() => {
    if (!position || !menuRef.current) return;
    const { width, height } = menuRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(position.x, window.innerWidth - width - 8));
    const preferredY = position.y + height > window.innerHeight - 8 && position.above !== undefined
      ? position.above - height : position.y;
    const y = Math.max(8, Math.min(preferredY, window.innerHeight - height - 8));
    if (x !== position.x || y !== position.y) setPosition({ ...position, x, y });
  }, [position]);

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onScroll = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) close();
    };
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [position]);

  return (
    <div
      className={className}
      style={style}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          !event.target.closest('button, a, input, textarea, [data-action-menu]')
        ) {
          onSurfaceClick?.();
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disableTouchContextMenu && window.matchMedia('(pointer: coarse)').matches) return;
        open(event.clientX, event.clientY, undefined, event.currentTarget);
      }}
    >
      {children}
      {showButton && (
        <button
          type="button"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={Boolean(position)}
          onClick={(event) => {
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            if (position) setPosition(null);
            else open(rect.right - Math.min(256, window.innerWidth - 16), rect.bottom + 4, rect.top - 4, event.currentTarget);
          }}
          className={buttonClassName ?? "nodrag nopan flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#39545a] hover:text-white"}
        >
          {triggerIcon ?? <MoreVertical className="h-5 w-5" />}
        </button>
      )}
      {position &&
        createPortal(
          <div
            data-action-menu
            className="fixed inset-0 z-[100]"
            onClick={(event) => {
              event.stopPropagation();
              setPosition(null);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setPosition(null);
            }}
          >
            <div
              ref={menuRef}
              role="menu"
              aria-label={label}
              style={{
                left: position.x,
                top: position.y,
                ...(position.noteColor ? { '--note-color': position.noteColor } : {}),
              } as CSSProperties}
              onClick={(event) => event.stopPropagation()}
              className={`animate-dropdown-in fixed max-h-[calc(100dvh-16px)] w-64 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-[#4b636d] bg-[#293d48] p-1.5 shadow-2xl ${position.noteColor ? 'note-theme note-popup' : ''}`}
            >
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  role={action.checked === undefined ? 'menuitem' : 'menuitemradio'}
                  aria-checked={action.checked}
                  disabled={action.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPosition(null);
                    action.onSelect();
                  }}
                  className={
                    'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm leading-5 hover:bg-[#2b3445] disabled:opacity-40 ' +
                    (action.danger ? 'text-rose-400' : 'text-slate-200')
                  }
                >
                  <span className="flex shrink-0 items-center">{action.icon}</span>
                  <span className="min-w-0 flex-1 whitespace-normal break-words">{action.label}</span>
                  {action.checked && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-teal-300" />}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
