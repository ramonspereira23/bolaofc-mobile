/**
 * Pílula de status com ícone + label.
 *
 * Similar a `AppChip` mas pensada para status dinâmicos de entidades
 * (ex.: partida "Ativo", "Sem palpite", "Fechado"). O ícone fica
 * sempre à esquerda e a label em `bodyStrong` (sem uppercase) para
 * ficar mais legível em listas.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { appDs, radius, spacing } from '../../theme';

export type StatusPillStatus =
  | 'active'
  | 'pending'
  | 'closed'
  | 'locked'
  | 'success'
  | 'danger'
  | 'info';

export interface StatusPillProps {
  status: StatusPillStatus;
  label: string;
  /** Sobrescreve o ícone padrão do status. */
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}

interface StatusSpec {
  bg: string;
  border: string;
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
}

function getSpec(status: StatusPillStatus): StatusSpec {
  switch (status) {
    case 'pending':
      return {
        bg: appDs.warningBackground,
        border: 'rgba(245, 158, 11, 0.35)',
        text: appDs.warningText,
        icon: 'time-outline',
      };
    case 'closed':
      return {
        bg: appDs.surfaceElevated,
        border: appDs.border,
        text: appDs.textSecondary,
        icon: 'lock-closed-outline',
      };
    case 'locked':
      return {
        bg: appDs.dangerSoft,
        border: 'rgba(248, 113, 113, 0.35)',
        text: appDs.danger,
        icon: 'close-circle-outline',
      };
    case 'success':
      return {
        bg: appDs.primaryDim,
        border: appDs.borderStrong,
        text: appDs.primary,
        icon: 'checkmark-circle-outline',
      };
    case 'danger':
      return {
        bg: appDs.dangerSoft,
        border: 'rgba(248, 113, 113, 0.35)',
        text: appDs.danger,
        icon: 'alert-circle-outline',
      };
    case 'info':
      return {
        bg: appDs.tealSoft,
        border: 'rgba(22, 199, 180, 0.35)',
        text: appDs.teal,
        icon: 'information-circle-outline',
      };
    case 'active':
    default:
      return {
        bg: appDs.primaryDim,
        border: appDs.borderStrong,
        text: appDs.primary,
        icon: 'ellipse',
      };
  }
}

export function StatusPill({ status, label, icon, style }: StatusPillProps) {
  const spec = getSpec(status);
  return (
    <View style={[styles.pill, { backgroundColor: spec.bg, borderColor: spec.border }, style]}>
      <Ionicons name={icon ?? spec.icon} size={12} color={spec.text} />
      <AppText variant="label" color={spec.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});
