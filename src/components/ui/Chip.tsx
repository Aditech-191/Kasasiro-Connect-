import type { ReactNode } from 'react';

interface ChipProps {
  selected?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}

export function Chip({
  selected = false,
  onClick,
  icon,
  children,
  className = '',
  disabled = false,
}: ChipProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-[44px] sm:min-h-[48px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
        selected
          ? 'bg-[#1B7F3B] text-white border-[#1B7F3B]'
          : 'bg-white dark:bg-slate-900 text-[#1F2937] dark:text-slate-100 border-[#D4DDD0] dark:border-slate-700 hover:border-[#1B7F3B]'
      } ${className}`}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}
