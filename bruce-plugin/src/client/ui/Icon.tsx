import type { CSSProperties } from 'react';

export type IconName =
  | 'today'
  | 'body'
  | 'diet'
  | 'workout'
  | 'cup'
  | 'sun'
  | 'moon'
  | 'pencil'
  | 'arrow-up'
  | 'x'
  | 'info'
  | 'sparkle'
  | 'chevron-down'
  | 'refresh'
  | 'goal';

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ name, size = 16, strokeWidth = 1.6 }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    style: { display: 'block', flex: 'none' } as CSSProperties,
  };

  switch (name) {
    case 'today':
      return (
        <svg {...common}>
          <path d="M9 5h10M9 12h10M9 19h10" />
          <path d="m3.5 5 1.5 1.5L7.5 4M3.5 12l1.5 1.5L7.5 11M3.5 19l1.5 1.5L7.5 18" />
        </svg>
      );
    case 'body':
      return (
        <svg {...common}>
          <path d="M4 19V5M4 19h16" />
          <path d="m7 15 4-4 3 3 4.5-5.5" />
        </svg>
      );
    case 'diet':
      return (
        <svg {...common}>
          <path d="M6 3v7M4 3v4a2 2 0 0 0 4 0V3M6 10v11" />
          <path d="M17 3c-2 2-3 5-3 8h3v10" />
        </svg>
      );
    case 'workout':
      return (
        <svg {...common}>
          <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
        </svg>
      );
    case 'cup':
      return (
        <svg {...common}>
          <path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8Z" />
          <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
          <path d="M8 2.5c0 1.4 1 1.4 1 2.8M12 2.5c0 1.4 1 1.4 1 2.8" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5a8.5 8.5 0 1 0 11.7 11.7Z" />
        </svg>
      );
    case 'pencil':
      return (
        <svg {...common}>
          <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
          <path d="m13.5 6.5 4 4" />
        </svg>
      );
    case 'arrow-up':
      return (
        <svg {...common}>
          <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5h.01" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...common}>
          <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        </svg>
      );
    case 'chevron-down':
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <path d="M20 4v5h-5" />
        </svg>
      );
    case 'goal':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        </svg>
      );
  }
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{ display: 'block' }}>
      <path
        d="M10.9 8.6h6.7a4.7 4.7 0 0 1 0 9.4h-6.7M10.9 18h7.7a4.8 4.8 0 0 1 0 9.6h-7.7V8.6"
        fill="none"
        stroke="#2f916a"
        strokeWidth={3.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M25.1 4.3c2.8-.3 5.1 1.4 5.6 4.5-2.8.6-5.2-1-5.6-4.5Z" fill="#eca447" />
    </svg>
  );
}

export function BruceSidebarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M2.5 12h4l2.2-5 3.2 10 2-5h5.6" />
      <circle cx="19.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}
