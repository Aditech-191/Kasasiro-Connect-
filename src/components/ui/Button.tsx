import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1B7F3B] hover:bg-[#15662F] text-white border border-transparent shadow-xs',
  accent:
    'bg-[#FFC72C] hover:bg-[#F0B619] text-[#1F2937] border border-[#E2AE18] font-bold shadow-xs',
  secondary:
    'bg-white dark:bg-slate-800 hover:bg-[#F8FAF5] dark:hover:bg-slate-700 text-[#1F2937] dark:text-slate-100 border border-[#D4DDD0] dark:border-slate-700',
  danger:
    'bg-[#D9622B] hover:bg-[#B84F1E] text-white border border-transparent',
  ghost:
    'bg-transparent hover:bg-[#EDF2EA] dark:hover:bg-slate-800 text-[#1F2937] dark:text-slate-200 border border-transparent',
};

export function Button({
  variant = 'primary',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant]
      } ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
