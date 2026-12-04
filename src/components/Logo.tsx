import { useId } from "react";

export function Logo({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="64 64 896 896" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#232850" />
          <stop offset="1" stopColor="#0b0d1c" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="256" y1="200" x2="768" y2="816" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="0.55" stopColor="#818cf8" />
          <stop offset="1" stopColor="#fbbf5e" />
        </linearGradient>
      </defs>
      <rect x="64" y="64" width="896" height="896" rx="224" fill={`url(#${id}t)`} />
      <rect x="67" y="67" width="890" height="890" rx="221" fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="6" />
      <path d="M304 816V500C304 372 400 292 512 212C624 292 720 372 720 500V816" fill="none" stroke={`url(#${id}l)`} strokeWidth="64" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M248 816H776" fill="none" stroke={`url(#${id}l)`} strokeWidth="64" strokeLinecap="round" />
      <path d="M376 592H440L486 468L560 704L604 592H648" fill="none" stroke="#fdf4ff" strokeWidth="48" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
