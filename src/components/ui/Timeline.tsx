import { Check, Clock, PackageCheck, Truck } from 'lucide-react';

interface TimelineProps {
  status: 'open' | 'accepted' | 'collected' | 'cancelled' | string;
}

const STEPS = [
  { key: 'requested', label: 'Requested', icon: Clock },
  { key: 'accepted', label: 'Accepted', icon: Check },
  { key: 'ontheway', label: 'On the way', icon: Truck },
  { key: 'collected', label: 'Collected', icon: PackageCheck },
] as const;

export function Timeline({ status }: TimelineProps) {
  if (status === 'cancelled') {
    return (
      <div className="text-xs font-semibold text-[#9B3B10] dark:text-orange-300">
        Request cancelled
      </div>
    );
  }

  // Map backend statuses (open | accepted | collected) to the 4-stage visual timeline
  const activeStage =
    status === 'collected' ? 4 : status === 'accepted' ? 2 : 0;

  return (
    <ol className="grid grid-cols-4 gap-1.5 pt-2" aria-label="Pickup status timeline">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const completed = idx < activeStage || status === 'collected';
        const current = idx === activeStage && status !== 'collected';

        return (
          <li key={step.key} className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  completed
                    ? 'bg-[#1B7F3B] text-white'
                    : current
                      ? 'bg-[#FFC72C] text-[#1F2937]'
                      : 'bg-[#E5ECE2] dark:bg-slate-800 text-[#6B7280] dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {idx < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 ${
                    completed ? 'bg-[#1B7F3B]' : 'bg-[#DDE5D7] dark:bg-slate-800'
                  }`}
                />
              )}
            </div>
            <span
              className={`text-[11px] leading-tight font-medium ${
                completed || current
                  ? 'text-[#1F2937] dark:text-slate-100 font-semibold'
                  : 'text-[#6B7280] dark:text-slate-400'
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
