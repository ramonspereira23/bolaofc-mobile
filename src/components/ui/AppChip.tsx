/**
 * Chip/pill compacto do DS premium.
 *
 * Usar para status, filtros e metadados curtos. Para CTAs
 * interativos prefira `AppButton` variant `ghost`/`secondary`.
 */
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { appDs, radius, spacing } from '../../theme';

export type AppChipTone =
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'pro'
  | 'secondary';

export interface AppChipProps {
  tone?: AppChipTone;
  icon?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
  style?: ViewStyle;
}

function toneColors(tone: AppChipTone): {
  bg: string;
  border: string;
  text: string;
  icon: string;
} {
  switch (tone) {
    case 'success':
      return {
        bg: appDs.primaryDim,
        border: appDs.borderStrong,
        text: appDs.primary,
        icon: appDs.primary,
      };
    case 'warning':
      return {
        bg: appDs.warningBackground,
        border: 'rgba(245, 158, 11, 0.35)',
        text: appDs.warningText,
        icon: appDs.warningText,
      };
    case 'danger':
      return {
        bg: appDs.dangerSoft,
        border: 'rgba(248, 113, 113, 0.35)',
        text: appDs.danger,
        icon: appDs.danger,
      };
    case 'pro':
      return {
        bg: appDs.goldSoft,
        border: 'rgba(234, 179, 8, 0.45)',
        text: appDs.gold,
        icon: appDs.goldHighlight,
      };
    case 'secondary':
      return {
        bg: appDs.surfaceElevated,
        border: appDs.border,
        text: appDs.textSecondary,
        icon: appDs.textSecondary,
      };
    case 'info':
    default:
      return {
        bg: appDs.tealSoft,
        border: 'rgba(22, 199, 180, 0.35)',
        text: appDs.teal,
        icon: appDs.teal,
      };
  }
}

export function AppChip({ tone = 'info', icon, children, style }: AppChipProps) {
  const c = toneColors(tone);
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: c.bg, borderColor: c.border },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={12} color={c.icon} /> : null}
      <AppText variant="label" color={c.text} style={styles.text}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  text: {
    letterSpacing: 0.6,
  },
});
