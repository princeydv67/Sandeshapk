import React from 'react';
import { Plus } from 'lucide-react';
import { cn } from '../../lib/utils';

interface StatusRingProps {
  photoURL?: string;
  name?: string;
  postsCount?: number;
  hasUnviewed?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isOwnEmpty?: boolean;
  className?: string;
  onClick?: () => void;
}

const SIZE_CONFIGS = {
  sm: { outer: 40, inner: 34, r: 18.5, strokeWidth: 2.2, badgeSize: 14, badgeIcon: 10 },
  md: { outer: 48, inner: 42, r: 22.5, strokeWidth: 2.5, badgeSize: 16, badgeIcon: 12 },
  lg: { outer: 56, inner: 48, r: 26.5, strokeWidth: 3, badgeSize: 18, badgeIcon: 12 },
  xl: { outer: 68, inner: 60, r: 32.5, strokeWidth: 3, badgeSize: 22, badgeIcon: 14 },
};

export const StatusRing: React.FC<StatusRingProps> = ({
  photoURL,
  name,
  postsCount = 0,
  hasUnviewed = false,
  size = 'md',
  isOwnEmpty = false,
  className,
  onClick,
}) => {
  const config = SIZE_CONFIGS[size] || SIZE_CONFIGS.md;
  const { outer, inner, r, strokeWidth, badgeSize, badgeIcon } = config;
  const center = outer / 2;
  const circumference = 2 * Math.PI * r;

  const count = postsCount;
  const hasRing = count > 0;
  const strokeColor = hasUnviewed ? '#00a884' : '#8696a0';

  // SVG dash array calculation for segmented status ring
  let strokeDasharray = 'none';
  let strokeDashoffset = 0;

  if (count > 1) {
    const gap = Math.max(3, Math.min(6, 40 / count));
    const segment = (circumference - count * gap) / count;
    strokeDasharray = `${Math.max(1, segment)} ${gap}`;
    strokeDashoffset = gap / 2;
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 select-none',
        onClick && 'cursor-pointer',
        className,
      )}
      style={{ width: outer, height: outer }}
    >
      {/* Segmented / Solid Status SVG Ring */}
      {hasRing && (
        <svg
          className="absolute inset-0 -rotate-90 pointer-events-none"
          width={outer}
          height={outer}
          viewBox={`0 0 ${outer} ${outer}`}
        >
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* User Avatar Image or Initials */}
      <div
        className={cn(
          'rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 flex items-center justify-center transition-transform',
          !hasRing && 'border border-black/5 dark:border-white/10',
        )}
        style={{ width: inner, height: inner }}
      >
        {photoURL ? (
          <img
            src={photoURL}
            alt={name || 'Avatar'}
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
        ) : (
          <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
            {name ? name.substring(0, 2).toUpperCase() : '?'}
          </span>
        )}
      </div>

      {/* Own Status Empty "+" Badge */}
      {isOwnEmpty && (
        <div
          className="absolute -bottom-0.5 -right-0.5 bg-[#00a884] text-white rounded-full flex items-center justify-center ring-2 ring-white dark:ring-[#111b21] shadow-sm"
          style={{ width: badgeSize, height: badgeSize }}
        >
          <Plus style={{ width: badgeIcon, height: badgeIcon }} className="stroke-[3.5]" />
        </div>
      )}
    </div>
  );
};
