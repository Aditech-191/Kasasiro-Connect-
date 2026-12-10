import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  ankoleAccent?: boolean;
  padding?: 'sm' | 'md' | 'lg' | 'none';
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  children,
  className = '',
  ankoleAccent = false,
  padding = 'md',
}: CardProps) {
  return (
    <div
      className={`bg-white dark:bg-slate-900 border border-[#DDE5D7] dark:border-slate-800 rounded-2xl overflow-hidden ${className}`}
    >
      {ankoleAccent && <div className="h-1.5 w-full ankole-border-top" aria-hidden="true" />}
      <div className={PADDING_MAP[padding]}>{children}</div>
    </div>
  );
}
