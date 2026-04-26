import type { DimensionValue } from 'react-native';

import { SkeletonBase, type SkeletonBaseProps } from './SkeletonBase';

export interface SkeletonLineProps extends Omit<SkeletonBaseProps, 'height'> {
  width?: DimensionValue;
  /** Altura da linha. Default: `14`. */
  height?: number;
}

/** Skeleton retangular finito — ideal para simular linhas de texto. */
export function SkeletonLine({ width = '100%', height = 14, ...rest }: SkeletonLineProps) {
  return <SkeletonBase width={width} height={height} borderRadius={height / 2} {...rest} />;
}
