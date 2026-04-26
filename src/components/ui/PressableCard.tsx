/**
 * Wrapper padrão para feedback de press "premium".
 *
 * - `opacity 0.85` enquanto pressionado.
 * - `scale(0.98)` animado via `Animated` (nativo, 120ms).
 * - `haptics.tap()` no `onPressIn` (salvo se `disabled`).
 *
 * Use em cards, chips e list items que não usem `AppButton`.
 *
 * Exemplo:
 * ```tsx
 * <PressableCard onPress={openGroup} accessibilityLabel="Abrir grupo">
 *   <GroupHeroCard ... />
 * </PressableCard>
 * ```
 */
import { forwardRef, useRef, type ElementRef } from 'react';
import { Animated, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '../../lib/haptics';

import { Pressable } from './RNPressable';

export interface PressableCardProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Desabilita haptic (mantém pressable). */
  disableHaptic?: boolean;
  /** Escala final no press. Default: `0.98`. */
  pressedScale?: number;
  /** Opacidade final no press. Default: `0.85`. */
  pressedOpacity?: number;
}

export const PressableCard = forwardRef<ElementRef<typeof Pressable>, PressableCardProps>(
  function PressableCard(
    {
      style,
      onPressIn,
      onPressOut,
      disabled,
      disableHaptic = false,
      pressedScale = 0.98,
      pressedOpacity = 0.85,
      children,
      ...rest
    },
    ref,
  ) {
    const scale = useRef(new Animated.Value(1)).current;
    const opacity = useRef(new Animated.Value(1)).current;

    const animateTo = (nextScale: number, nextOpacity: number) => {
      Animated.parallel([
        Animated.timing(scale, {
          toValue: nextScale,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: nextOpacity,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start();
    };

    const handlePressIn = (e: GestureResponderEvent) => {
      if (!disabled) {
        animateTo(pressedScale, pressedOpacity);
        if (!disableHaptic) haptics.tap();
      }
      onPressIn?.(e);
    };

    const handlePressOut = (e: GestureResponderEvent) => {
      animateTo(1, 1);
      onPressOut?.(e);
    };

    return (
      <Animated.View style={[{ transform: [{ scale }], opacity }, style]}>
        <Pressable
          ref={ref}
          disabled={disabled}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          {...rest}
        >
          {typeof children === 'function'
            ? (state) => (children as (s: { pressed: boolean }) => React.ReactNode)(state)
            : children}
        </Pressable>
      </Animated.View>
    );
  },
);
