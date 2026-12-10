interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  sublabel?: string;
}

export function ProgressRing({
  percent,
  size = 84,
  strokeWidth = 8,
  label,
  sublabel,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="inline-flex items-center gap-3.5">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-[#E3EBE0] dark:text-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1B7F3B"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute font-mono-num text-sm font-bold text-[#1F2937] dark:text-slate-100">
          {clamped}%
        </span>
      </div>
      <div>
        <div className="text-sm font-bold font-display text-[#1F2937] dark:text-slate-100">
          {label}
        </div>
        {sublabel && (
          <div className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">{sublabel}</div>
        )}
      </div>
    </div>
  );
}
