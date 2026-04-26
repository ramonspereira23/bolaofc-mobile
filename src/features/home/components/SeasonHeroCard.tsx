/**
 * Card de "temporada" da Home Premium.
 *
 * Exibe o grupo ativo como headline + chips (`Participando` / `PRO`) e dois
 * mini-cards com `MEMBROS` e `RODADAS`. Quando `onPressChangeGroup` é passado,
 * um ícone de troca fica acessível na ponta direita.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppCard, AppChip, AppText, StatusPill } from '../../../components/ui';
import { Pressable } from '../../../components/ui/RNPressable';
import { t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing, typography } from '../../../theme';

export interface SeasonHeroCardProps {
  groupName: string;
  groupPlan?: 'free' | 'pro';
  isParticipating: boolean;
  members: number | null | undefined;
  rounds: number | null | undefined;
  onPressChangeGroup?: () => void;
}

export function SeasonHeroCard({
  groupName,
  groupPlan = 'free',
  isParticipating,
  members,
  rounds,
  onPressChangeGroup,
}: SeasonHeroCardProps) {
  return (
    <AppCard elevated style={styles.card}>
      <View style={styles.accent} />
      <View style={styles.header}>
        <View style={styles.titles}>
          <AppText variant="label" color={appDs.textMuted}>
            {t.home.premium.seasonLabel}
          </AppText>
          <AppText variant="title" numberOfLines={2} style={styles.title}>
            {groupName}
          </AppText>
          <View style={styles.badges}>
            {isParticipating ? (
              <StatusPill status="success" label={t.home.premium.participating} />
            ) : null}
            {groupPlan === 'pro' ? (
              <AppChip tone="pro" icon="sparkles">
                {t.home.premium.proBadge}
              </AppChip>
            ) : null}
          </View>
        </View>
        {onPressChangeGroup ? (
          <Pressable
            onPress={onPressChangeGroup}
            accessibilityRole="button"
            accessibilityLabel={t.home.premium.changeGroupA11y}
            hitSlop={10}
            style={({ pressed }) => [styles.switchBtn, pressed && styles.pressed]}
          >
            <Ionicons name="swap-horizontal" size={18} color={appDs.primary} />
          </Pressable>
        ) : (
          <View style={styles.iconOrb}>
            <Ionicons name="football" size={22} color={appDs.primary} />
          </View>
        )}
      </View>

      <View style={styles.metaRow}>
        <MetaTile
          icon="people-outline"
          label={t.home.premium.members}
          value={toCount(members)}
        />
        <MetaTile
          icon="layers-outline"
          label={t.home.premium.rounds}
          value={toCount(rounds)}
        />
      </View>
    </AppCard>
  );
}

function MetaTile({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileIcon}>
        <Ionicons name={icon} size={16} color={appDs.primary} />
      </View>
      <View style={styles.tileBody}>
        <AppText variant="label" color={appDs.textMuted}>
          {label}
        </AppText>
        <AppText style={[typography.title, styles.tileValue]} color={appDs.text}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

function toCount(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '—';
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: appDs.primary,
    opacity: 0.9,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titles: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    marginTop: 2,
    lineHeight: 28,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  iconOrb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: appDs.surfaceElevated,
    borderWidth: 1,
    borderColor: appDs.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  tile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: appDs.border,
    padding: spacing.sm,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: appDs.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBody: { flex: 1 },
  tileValue: {
    marginTop: 2,
    fontSize: 18,
    lineHeight: 22,
  },
  pressed: { opacity: 0.85 },
});
