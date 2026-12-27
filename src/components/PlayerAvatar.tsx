import { getInitials } from '../lib/scoring';

interface PlayerAvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-sm',
  md: 'h-11 w-11 text-base',
};

export function PlayerAvatar({ name, color, size = 'sm', className = '' }: PlayerAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-xs select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: color }}
    >
      {getInitials(name)}
    </span>
  );
}
