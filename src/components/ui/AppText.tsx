/**
 * Texto do Design System.
 *
 * Consome sempre `typography.<variant>` para garantir Poppins em toda a UI.
 * Deve ser o componente padrão nas telas premium; `<Text>` nativo continua
 * válido apenas quando não dá pra usar AppText (ex.: animações low-level).
 */
import type { ReactNode } from 'react';
import { Text, type TextProps } from 'react-native';

import { typography, type TypographyVariant } from '../../theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  /** Cor customizada (sobrescreve a cor padrão da variant). */
  color?: string;
  children?: ReactNode;
}

export function AppText({
  variant = 'body',
  color,
  style,
  children,
  ...rest
}: AppTextProps) {
  const baseStyle = typography[variant];
  return (
    <Text
      {...rest}
      style={[baseStyle, color ? { color } : null, style]}
      allowFontScaling={rest.allowFontScaling ?? true}
    >
      {children}
    </Text>
  );
}
