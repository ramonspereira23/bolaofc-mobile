import { SkeletonBase, type SkeletonBaseProps } from './SkeletonBase';

export interface SkeletonAvatarProps extends Omit<SkeletonBaseProps, 'width' | 'height' | 'borderRadius'> {
  /** Lado do avatar quadrado. Default: `44`. */
  size?: number;
}

/** Skeleton circular para avatares / orbs. */
export function SkeletonAvatar({ size = 44, ...rest }: SkeletonAvatarProps) {
  return <SkeletonBase width={size} height={size} borderRadius={size / 2} {...rest} />;
}
