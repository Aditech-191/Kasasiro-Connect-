import { Check } from 'lucide-react';

interface StepperProps {
  steps: string[];
  currentStep: number; // 0-indexed
}

export function Stepper({ steps, currentStep }: StepperProps) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Progress steps">
      {steps.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <li key={label} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full text-xs font-bold font-mono-num flex items-center justify-center shrink-0 ${
                  done
                    ? 'bg-[#1B7F3B] text-white'
                    : active
                      ? 'bg-[#FFC72C] text-[#1F2937]'
                      : 'bg-[#E5ECE2] dark:bg-slate-800 text-[#4B5563] dark:text-slate-400'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-xs font-semibold truncate ${
                  active || done
                    ? 'text-[#1F2937] dark:text-slate-100'
                    : 'text-[#6B7280] dark:text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
            <div
              className={`h-1 rounded-full ${
                done
                  ? 'bg-[#1B7F3B]'
                  : active
                    ? 'bg-[#FFC72C]'
                    : 'bg-[#E5ECE2] dark:bg-slate-800'
              }`}
            />
          </li>
        );
      })}
    </ol>
  );
}
