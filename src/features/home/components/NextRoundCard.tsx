/**
 * Card hero "Próxima rodada" com gradiente verde suave e countdown grande.
 *
 * Quando o usuário ainda não tem palpite salvo, exibe um badge vermelho
 * pequeno "Sem palpite" no topo do card.
 */
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { formatCountdownBig, useCountdown, type CountdownParts } from './useCountdown';
import { AppChip, AppText } from '../../../components/ui';
import { Pressable } from '../../../components/ui/RNPressable';
import { fmt, t } from '../../../i18n/pt-BR';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing, typography } from '../../../theme';

const MS_DAY = 86_400_000;
const MS_HOUR = 3_600_000;

type Urgency = 'calm' | 'soon' | 'urgent' | 'closed';

function urgencyFromCountdown(parts: CountdownParts | null): Urgency {
  if (!parts || parts.diffMs <= 0) return 'closed';
  if (parts.diffMs < MS_HOUR) return 'urgent';
  if (parts.diffMs < MS_DAY) return 'soon';
  return 'calm';
}

function urgencyVisual(urgency: Urgency): {
  gradient: [string, string];
  border: string;
  accent: string;
  countdown: string;
  flame: string;
} {
  switch (urgency) {
    case 'soon':
      return {
        gradient: [appDs.secondarySoft, appDs.surface],
        border: 'rgba(168, 85, 247, 0.5)',
        accent: appDs.secondary,
        countdown: appDs.text,
        flame: appDs.secondary,
      };
    case 'urgent':
      return {
        gradient: [appDs.dangerSoft, appDs.surface],
        border: 'rgba(248, 113, 113, 0.55)',
        accent: appDs.danger,
        countdown: appDs.danger,
        flame: appDs.danger,
      };
    case 'closed':
      return {
        gradient: [appDs.primaryDim, appDs.surface],
        border: appDs.border,
        accent: appDs.textMuted,
        countdown: appDs.textSecondary,
        flame: appDs.textMuted,
      };
    default:
      return {
        gradient: [appDs.primaryDim, appDs.surface],
        border: appDs.borderStrong,
        accent: appDs.primary,
        countdown: appDs.text,
        flame: appDs.primary,
      };
  }
}

export interface NextRoundCardProps {
  roundLabel: string;
  kickoffAt: Date | string | null | undefined;
  matchesCount: number;
  userHasBet: boolean;
  onPress: () => void;
}

export function NextRoundCard({
  roundLabel,
  kickoffAt,
  matchesCount,
  userHasBet,
  onPress,
}: NextRoundCardProps) {
  const parts = useCountdown(kickoffAt);
  const countdown = formatCountdownBig(parts);
  const isExpired = !parts || parts.diffMs <= 0;
  const urgency = urgencyFromCountdown(parts);
  const vis = urgencyVisual(urgency);
  const matchesLabel = matchesCount === 1
    ? fmt(t.home.premium.matchesCountSingular, { n: matchesCount })
    : fmt(t.home.premium.matchesCountPlural, { n: matchesCount });

  const a11yHint =
    urgency === 'urgent'
      ? t.home.premium.nextRoundUrgencyHintUrgent
      : urgency === 'soon'
        ? t.home.premium.nextRoundUrgencyHintSoon
        : undefined;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => haptics.tap()}
      accessibilityRole="button"
      accessibilityLabel={t.home.premium.nextRoundCta}
      accessibilityHint={a11yHint}
      style={({ pressed }) => [styles.wrapper, { borderColor: vis.border }, pressed && styles.pressed]}
    >
      <LinearGradient
        colors={vis.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <View style={styles.headerRow}>
          <View style={styles.eyebrowWrap}>
            <Ionicons name="flame" size={14} color={vis.flame} />
            <AppText variant="label" color={vis.accent}>
              {t.home.premium.nextRoundLabel}
            </AppText>
          </View>
          {!userHasBet ? (
            <AppChip tone="danger" icon="alert-circle">
              {t.home.premium.noGuess}
            </AppChip>
          ) : null}
        </View>

        <AppText variant="heading" style={styles.roundTitle}>
          {roundLabel}
        </AppText>

        <AppText
          style={[typography.display, styles.countdown]}
          color={isExpired ? appDs.textSecondary : vis.countdown}
          numberOfLines={1}
        >
          {countdown}
        </AppText>

        <View style={styles.metaRow}>
          <AppText variant="caption" color={appDs.textSecondary}>
            {isExpired ? t.bets.marketClosed : t.home.premium.marketClosesIn}
          </AppText>
          <View style={styles.dot} />
          <AppText variant="caption" color={appDs.textSecondary}>
            {matchesLabel}
          </AppText>
        </View>

        <View style={styles.cta}>
          <AppText variant="bodyStrong" color={vis.accent}>
            {t.home.premium.nextRoundCta}
          </AppText>
          <Ionicons name="arrow-forward" size={18} color={vis.accent} />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: appDs.surface,
    ...appDs.shadows.card,
  },
  pressed: { opacity: 0.92 },
  gradient: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  eyebrowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  roundTitle: {
    marginTop: spacing.xs,
  },
  countdown: {
    marginTop: spacing.xs,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: appDs.textMuted,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
});
