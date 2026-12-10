import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  isOpen,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'sm:max-w-xl',
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kc-modal-title"
    >
      <div
        className={`w-full ${maxWidthClass} bg-white dark:bg-slate-900 border border-[#DDE5D7] dark:border-slate-800 rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-xl`}
      >
        <div className="h-1.5 w-full ankole-border-top" aria-hidden="true" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DDE5D7] dark:border-slate-800">
            <div>
              <h2
                id="kc-modal-title"
                className="text-xl font-bold font-display text-[#1F2937] dark:text-slate-100"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-sm text-[#4B5563] dark:text-slate-400 mt-1">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#4B5563] dark:text-slate-300 hover:bg-[#F8FAF5] dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
