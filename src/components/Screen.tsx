import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '../theme';

export interface ScreenProps {
  children: ReactNode;
  /** Estilos extras aplicados ao container interno (depois do safe-area). */
  style?: StyleProp<ViewStyle>;
  /** Desativa o padding horizontal padrão (útil para telas full-bleed). */
  noPadding?: boolean;
  /** Cor de fundo do Screen (padrão: `colors.background`). */
  background?: string;
  /**
   * Lista de bordas que devem respeitar o notch/safe-area.
   * Por padrão todas — útil para telas sob stacks nativos (sem header).
   */
  edges?: { top?: boolean; bottom?: boolean; left?: boolean; right?: boolean };
}

/**
 * Container padrão de toda tela: aplica safe-area no notch (iOS) e nas
 * bordas edge-to-edge do Android, e um padding horizontal consistente.
 */
export function Screen({
  children,
  style,
  noPadding = false,
  background = colors.background,
  edges = { top: true, bottom: true, left: true, right: true },
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const paddingTop = edges.top ? insets.top : 0;
  const paddingBottom = edges.bottom ? insets.bottom : 0;
  const paddingLeft = (edges.left ? insets.left : 0) + (noPadding ? 0 : spacing.lg);
  const paddingRight = (edges.right ? insets.right : 0) + (noPadding ? 0 : spacing.lg);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: background, paddingTop, paddingBottom, paddingLeft, paddingRight },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
