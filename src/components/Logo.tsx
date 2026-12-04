import { useId } from "react";

export function Logo({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="32 32 960 960" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#323a86" />
          <stop offset="1" stopColor="#151a45" />
        </linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#818cf8" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="32" y="32" width="960" height="960" rx="236" fill={`url(#${id}t)`} />
      <rect x="40" y="40" width="944" height="944" rx="228" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="14" />
      <path d="M272 832V500C272 360 392 270 512 190C632 270 752 360 752 500V832Z" fill={`url(#${id}a)`} />
      <path d="M376 832V526C376 440 448 384 512 340C576 384 648 440 648 526V832Z" fill="#111538" />
      <circle cx="512" cy="600" r="46" fill={`url(#${id}l)`} />
    </svg>
  );
}
