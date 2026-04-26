/**
 * CTA "Criar grupo" no topo da lista.
 *
 * - Plano grátis: 1 grupo como dono; chip explica limite.
 * - PRO: cria vários grupos e limites de vagas conforme plano (backend).
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppChip, AppText } from '../../../components/ui';
import { Pressable } from '../../../components/ui/RNPressable';
import { t } from '../../../i18n/pt-BR';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing } from '../../../theme';

export interface CreateGroupCardProps {
  isPro: boolean;
  /** Se já atingiu o máximo de grupos próprios no grátis (PRO = sempre true na prática). */
  canCreateGroup: boolean;
  onPressCreate: () => void;
}

export function CreateGroupCard({ isPro, canCreateGroup, onPressCreate }: CreateGroupCardProps) {
  const handlePress = () => {
    haptics.tap();
    onPressCreate();
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={t.groups.premium.createGroup}
      accessibilityHint={!isPro ? t.groups.premium.freeTierBadgeA11y : undefined}
      style={({ pressed }) => [
        styles.card,
        !canCreateGroup && styles.cardMuted,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="add" size={26} color={appDs.primary} />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong" style={styles.title}>
            {t.groups.premium.createGroup}
          </AppText>
          {isPro ? (
            <AppChip tone="pro">{t.groups.premium.proBadge}</AppChip>
          ) : (
            <AppChip tone="secondary">{t.groups.premium.freeTierBadge}</AppChip>
          )}
        </View>
        <AppText variant="caption" color={appDs.textSecondary}>
          {t.groups.premium.createGroupSub}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={appDs.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: appDs.surface,
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...appDs.shadows.card,
  },
  cardMuted: { opacity: 0.72 },
  pressed: { opacity: 0.9 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  title: { fontSize: 15 },
});
