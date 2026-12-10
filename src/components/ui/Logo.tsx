interface LogoProps {
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function Logo({ showWordmark = true, size = 'md' }: LogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={iconSize}
      >
        <path
          d="M24 4C14.6 4 7 11.6 7 21c0 10.6 12.6 20.6 15.8 22.9a2 2 0 0 0 2.4 0C28.4 41.6 41 31.6 41 21c0-9.4-7.6-17-17-17Z"
          fill="#1B7F3B"
          stroke="#FFC72C"
          strokeWidth="2.5"
        />
        <path
          d="M17.5 21.5l3.2-5.2h6.6l3.2 5.2"
          stroke="#F8FAF5"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M29.5 25l-5.5 3.6L18.5 25"
          stroke="#FFC72C"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="21" r="2.3" fill="#FFC72C" />
      </svg>
      {showWordmark && (
        <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-[#1F2937] dark:text-slate-100 whitespace-nowrap">
          Kasasiro Connect
        </span>
      )}
    </span>
  );
}

export function BodaIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="5.5" cy="17.5" r="3" />
      <circle cx="18.5" cy="17.5" r="3" />
      <path d="M5.5 17.5L9 10h4l2 4h3.5" />
      <path d="M13 10l1.5-3H17" />
      <rect x="3" y="8" width="5" height="4" rx="1" />
    </svg>
  );
}

export function MatookeBasketIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 10h16l-1.8 8.5a2 2 0 0 1-2 1.5H7.8a2 2 0 0 1-2-1.5L4 10Z" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <path d="M7.5 14h9" />
      <path d="M8.5 17h7" />
    </svg>
  );
}
