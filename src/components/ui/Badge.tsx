import type { ReactNode } from 'react';

type BadgeTone = 'green' | 'yellow' | 'terracotta' | 'neutral';

interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const TONE_MAP: Record<BadgeTone, string> = {
  green:
    'bg-[#EAF6EE] dark:bg-emerald-950/60 text-[#145E2C] dark:text-emerald-300 border-[#BDE2C8] dark:border-emerald-800',
  yellow:
    'bg-[#FFF6DB] dark:bg-amber-950/60 text-[#7A5200] dark:text-amber-300 border-[#F3D57C] dark:border-amber-800',
  terracotta:
    'bg-[#FCECE5] dark:bg-orange-950/60 text-[#9B3B10] dark:text-orange-300 border-[#F2BCA5] dark:border-orange-800',
  neutral:
    'bg-[#F1F5EE] dark:bg-slate-800 text-[#374151] dark:text-slate-200 border-[#D4DDD0] dark:border-slate-700',
};

export function Badge({
  tone = 'neutral',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${TONE_MAP[tone]} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
