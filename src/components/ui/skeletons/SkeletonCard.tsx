import { SkeletonBase, type SkeletonBaseProps } from './SkeletonBase';

export type SkeletonCardProps = SkeletonBaseProps;

/** Skeleton de card — radius `12` por padrão (convenção do DS). */
export function SkeletonCard({ height = 120, borderRadius = 12, ...rest }: SkeletonCardProps) {
  return <SkeletonBase height={height} borderRadius={borderRadius} {...rest} />;
}
