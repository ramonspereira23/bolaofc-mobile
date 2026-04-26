import { forwardRef, useCallback, useState, type ElementRef, type ReactNode } from 'react';
import {
  TouchableOpacity,
  type GestureResponderEvent,
  type PressableProps,
  type TouchableOpacityProps,
} from 'react-native';

type PressState = { pressed: boolean; hovered: boolean };

/**
 * Substitui o `Pressable` do `react-native` quando o export nativo falha no Hermes.
 * Mantém `style` em função e `children` em função (estado `pressed` / `hovered`).
 */
export const Pressable = forwardRef<ElementRef<typeof TouchableOpacity>, PressableProps>(
  function Pressable(
    {
      style,
      children,
      onPressIn,
      onPressOut,
      onHoverIn: _onHoverIn,
      onHoverOut: _onHoverOut,
      android_ripple: _androidRipple,
      ...rest
    },
    ref,
  ) {
    const [pressed, setPressed] = useState(false);
    const hovered = false;
    const state: PressState = { pressed, hovered };

    const resolvedStyle = typeof style === 'function' ? style(state) : style;

    const handlePressIn = useCallback(
      (e: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(e);
      },
      [onPressIn],
    );

    const handlePressOut = useCallback(
      (e: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(e);
      },
      [onPressOut],
    );

    const body: ReactNode =
      typeof children === 'function' ? (children as (s: PressState) => ReactNode)(state) : children;

    return (
      <TouchableOpacity
        ref={ref}
        activeOpacity={1}
        style={resolvedStyle}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        {...(rest as TouchableOpacityProps)}
      >
        {body}
      </TouchableOpacity>
    );
  },
);
