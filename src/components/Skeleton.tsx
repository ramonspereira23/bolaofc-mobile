import { useEffect, useMemo, useRef } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '../theme';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  /** Cor de base (útil em fundos escuros). Padrão: `colors.surfaceMuted`. */
  baseColor?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Skeleton loader simples, sem libs externas. Substitui ActivityIndicator
 * genérico em listas/cards para reduzir percepção de lentidão.
 *
 * Implementação: `Animated.Value` oscilando opacidade entre 0.4 e 1.0
 * (~1s por ciclo). Não precisa de `useNativeDriver: true` mas usamos para
 * animar no thread UI.
 */
export function Skeleton({
  width = '100%',
  height = 14,
  borderRadius: br = radius.sm,
  baseColor,
  style,
}: SkeletonProps) {
  const value = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 0.4,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);

  const animatedStyle = useMemo(() => ({ opacity: value }), [value]);

  return (
    <Animated.View
      style={[
        {
          backgroundColor: baseColor ?? colors.surfaceMuted,
          width: width as number | undefined,
          height,
          borderRadius: br,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

interface SkeletonStackProps {
  count?: number;
  gap?: number;
  lineHeight?: number;
}

export function SkeletonStack({ count = 3, gap = 12, lineHeight = 14 }: SkeletonStackProps) {
  const rows = Array.from({ length: count });
  return (
    <View style={{ gap }}>
      {rows.map((_, i) => (
        <Skeleton key={i} height={lineHeight} width={i === count - 1 ? '60%' : '100%'} />
      ))}
    </View>
  );
}

