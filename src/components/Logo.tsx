import { useId } from "react";

export function Logo({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="32 32 960 960" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2d2c28" />
          <stop offset="1" stopColor="#151513" />
        </linearGradient>
      </defs>
      <rect x="32" y="32" width="960" height="960" rx="236" fill={`url(#${id}t)`} />
      <rect x="206" y="176" width="612" height="560" rx="84" fill="#f3f1ec" />
      <rect x="290" y="260" width="212" height="392" rx="40" fill="#2dd4bf" />
      <rect x="534" y="260" width="200" height="180" rx="40" fill="#f5b73b" />
      <rect x="534" y="472" width="200" height="180" rx="40" fill="#5fcf80" />
      <rect x="150" y="780" width="724" height="64" rx="32" fill="#f3f1ec" />
    </svg>
  );
}
