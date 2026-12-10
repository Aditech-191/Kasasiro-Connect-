import type { ReactNode } from 'react';

export interface BottomNavItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
}

interface BottomNavProps<T extends string> {
  items: BottomNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
}

export function BottomNav<T extends string>({
  items,
  activeId,
  onSelect,
}: BottomNavProps<T>) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[64px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[#DDE5D7] dark:border-slate-800 grid grid-cols-4 items-center"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              active
                ? 'text-[#1B7F3B] dark:text-[#FFC72C] font-bold'
                : 'text-[#4B5563] dark:text-slate-400 font-medium'
            }`}
          >
            {item.icon}
            <span className="text-[11px] leading-tight whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
