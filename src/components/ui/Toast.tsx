import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-lg ${
          isError
            ? 'bg-[#FCECE5] dark:bg-orange-950 border-[#D9622B] text-[#7C2D12] dark:text-orange-100'
            : 'bg-[#1F2937] dark:bg-slate-800 border-[#1B7F3B] text-white'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm font-medium">
          {isError ? (
            <AlertTriangle className="w-4 h-4 text-[#D9622B] shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#FFC72C] shrink-0" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
