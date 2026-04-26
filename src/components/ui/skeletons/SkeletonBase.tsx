/**
 * Base shimmer usada por todos os skeletons do DS.
 *
 * Implementação leve (`Animated.loop` de opacidade 0.3 → 0.6), sem libs.
 * Hackeamos um pouco para aceitar `width` number | string e mantermos o
 * tipo final como `DimensionValue`, que é o aceito por `ViewStyle`.
 */
import { useEffect, useRef } from 'react';
import {
  Animated,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { appDs } from '../../../theme';

export interface SkeletonBaseProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  baseColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBase({
  width = '100%',
  height = 14,
  borderRadius = 8,
  baseColor,
  style,
}: SkeletonBaseProps) {
  const value = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 0.6, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.3, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);

  return (
    <Animated.View
      style={[
        {
          backgroundColor: baseColor ?? appDs.surfaceElevated,
          width,
          height,
          borderRadius,
          opacity: value,
        },
        style,
      ]}
    />
  );
}
