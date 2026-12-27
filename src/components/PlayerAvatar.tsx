import { getInitials } from '../lib/scoring';

interface PlayerAvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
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
