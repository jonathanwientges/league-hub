export function CrownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 48" fill="currentColor" aria-hidden="true">
      <path d="M6 40 2 13l15 11L32 3l15 21 15-11-4 27zM7 43h50v5H7z" />
    </svg>
  );
}

export function JewelCrown({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 48" aria-hidden="true">
      <path
        d="M7 39 3 14l14 10L32 4l15 20 14-10-4 25z"
        fill="#fff3c9"
        stroke="#241703"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M7 41h50v6H7z" fill="#241703" />
      <circle cx="32" cy="30" r="4" fill="#ff5d5d" />
      <circle cx="18" cy="32" r="3" fill="#2447d8" />
      <circle cx="46" cy="32" r="3" fill="#2447d8" />
    </svg>
  );
}

export function MicTrophy({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 130" aria-hidden="true">
      <defs>
        <linearGradient id="finale-mic-gold" x1="0" x2="1">
          <stop stopColor="#b97a0c" />
          <stop offset=".4" stopColor="#ffe9a6" />
          <stop offset="1" stopColor="#c98a12" />
        </linearGradient>
      </defs>
      <path d="M28 56h24l-5 74H33z" fill="url(#finale-mic-gold)" />
      <rect x="20" y="46" width="40" height="13" rx="4" fill="#8a5a06" />
      <circle cx="40" cy="27" r="25" fill="url(#finale-mic-gold)" />
      <path
        d="M17 18q23 9 46 0M15 29q25 9 50 0M20 41q20 7 40 0M31 4q-8 23 0 46M49 4q8 23 0 46M40 2v50"
        fill="none"
        stroke="#8a5a06"
        strokeWidth="1.6"
      />
    </svg>
  );
}
