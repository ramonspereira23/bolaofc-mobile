/**
 * Card visual do DS premium.
 *
 * - `tone='default'`: surface principal (mais escuro).
 * - `tone='subtle'`: surface elevada (fundos de seção internos).
 * - `tone='accent'`: realçado com borda verde (contexto ativo/em destaque).
 * - `elevated`: aplica `appDs.shadows.card` para dar profundidade.
 */
import type { ReactNode } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';

import { appDs } from '../../theme';

export type AppCardTone = 'default' | 'subtle' | 'accent';

export interface AppCardProps extends ViewProps {
  tone?: AppCardTone;
  elevated?: boolean;
  /** Quando `true`, remove o padding interno (para cards customizados). */
  noPadding?: boolean;
  children?: ReactNode;
}

export function AppCard({
  tone = 'default',
  elevated = false,
  noPadding = false,
  style,
  children,
  ...rest
}: AppCardProps) {
  const base: ViewStyle = {
    borderRadius: 12,
    padding: noPadding ? 0 : 16,
    borderWidth: 1,
  };
  const toneStyle: ViewStyle =
    tone === 'subtle'
      ? { backgroundColor: appDs.surfaceElevated, borderColor: appDs.border }
      : tone === 'accent'
        ? { backgroundColor: appDs.primaryDim, borderColor: appDs.borderStrong }
        : { backgroundColor: appDs.surface, borderColor: appDs.border };
  const shadow: ViewStyle = elevated ? appDs.shadows.card : {};

  return (
    <View {...rest} style={[base, toneStyle, shadow, style]}>
      {children}
    </View>
  );
}
