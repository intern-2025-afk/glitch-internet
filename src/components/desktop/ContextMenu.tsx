import { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  id: string;
  label: string;
  danger?: boolean;
  onSelect: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: readonly ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const buttons = Array.from(menuRef.current?.querySelectorAll('button') ?? []);
    buttons[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        prevFocusRef.current?.focus();
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (buttons.length === 0) return;
        e.preventDefault();
        const activeIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          activeIdx < 0 ? 0 : (activeIdx + dir + buttons.length) % buttons.length;
        buttons[nextIdx]?.focus();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [onClose]);

  const clampedX =
    typeof window !== 'undefined' ? Math.min(x, Math.max(8, window.innerWidth - 220)) : x;
  const clampedY =
    typeof window !== 'undefined'
      ? Math.min(y, Math.max(8, window.innerHeight - items.length * 36 - 72))
      : y;

  return (
    <div
      ref={menuRef}
      role="menu"
      className="desktop-context-menu"
      style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          className={`desktop-context-menu__item ${
            item.danger ? 'desktop-context-menu__item--danger' : ''
          }`}
          onClick={() => {
            item.onSelect();
            onClose();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

