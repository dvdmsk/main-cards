import { useEffect, useState, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface MenuAction {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface ActionMenuProps {
  actions: MenuAction[];
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  label: string;
  showButton?: boolean;
  buttonClassName?: string;
  onSurfaceClick?: () => void;
}

export function ActionMenu({
  actions,
  children,
  className,
  style,
  label,
  showButton = true,
  buttonClassName,
  onSurfaceClick,
}: ActionMenuProps) {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  const open = (x: number, y: number) => {
    const width = 192;
    const height = actions.length * 38 + 12;
    setPosition({
      x: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    });
  };

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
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
        open(event.clientX, event.clientY);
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
            else open(rect.right - 192, rect.bottom + 4);
          }}
          className={buttonClassName ?? "nodrag nopan flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#262d3d] hover:text-white"}
        >
          <MoreVertical className="h-5 w-5" />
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
              role="menu"
              aria-label={label}
              style={{ left: position.x, top: position.y }}
              onClick={(event) => event.stopPropagation()}
              className="fixed w-48 rounded-xl border border-[#343d50] bg-[#1b2230] p-1.5 shadow-2xl"
            >
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPosition(null);
                    action.onSelect();
                  }}
                  className={
                    'flex h-[38px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm hover:bg-[#2b3445] disabled:opacity-40 ' +
                    (action.danger ? 'text-rose-400' : 'text-slate-200')
                  }
                >
                  {action.icon} {action.label}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
