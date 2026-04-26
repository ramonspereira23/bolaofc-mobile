/**
 * Linha de ranking premium.
 *
 * Estrutura: posição (com medalha para top 3) · avatar (iniciais) · nome
 * (+ chip "Você" quando é o usuário logado) · trend ↑+2 / ↓-1 / – · pontos.
 *
 * O destaque da linha do usuário usa fundo `appDs.secondarySoft` + borda
 * roxa conforme spec `docs/prompts/premium/06-ranking-premium.md`.
 */
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, UserAvatar } from '../../../components/ui';
import { fmt, t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing } from '../../../theme';
import type { LeaderboardEntry } from '../types';

export interface RankRowProps {
  entry: LeaderboardEntry;
  isYou: boolean;
}

type Tier = 'gold' | 'silver' | 'bronze' | 'default';

function tierFor(position: number): Tier {
  if (position === 1) return 'gold';
  if (position === 2) return 'silver';
  if (position === 3) return 'bronze';
  return 'default';
}

function medalColor(tier: Tier): string | null {
  switch (tier) {
    case 'gold':
      return appDs.gold;
    case 'silver':
      return '#cbd5e1';
    case 'bronze':
      return '#fb923c';
    default:
      return null;
  }
}

function RankRowInner({ entry, isYou }: RankRowProps) {
  const tier = tierFor(entry.position);
  const medal = medalColor(tier);
  const delta = entry.rankDelta;
  const showTrend = typeof delta === 'number';
  const trendTone: 'up' | 'down' | 'neutral' = !showTrend
    ? 'neutral'
    : delta > 0
      ? 'up'
      : delta < 0
        ? 'down'
        : 'neutral';
  const trendLabel = !showTrend
    ? t.ranking.premium.trendFlat
    : delta > 0
      ? fmt(t.ranking.premium.trendUp, { n: delta })
      : delta < 0
        ? fmt(t.ranking.premium.trendDown, { n: Math.abs(delta) })
        : t.ranking.premium.trendFlat;

  const trendA11y =
    showTrend && trendTone !== 'neutral' && typeof delta === 'number'
      ? trendTone === 'up'
        ? fmt(t.ranking.premium.rowA11yTrendUp, { n: delta })
        : fmt(t.ranking.premium.rowA11yTrendDown, { n: Math.abs(delta) })
      : null;

  const accessibilityLabel = [
    `${entry.position}º ${entry.name}`,
    fmt(t.ranking.premium.rowA11yPoints, { n: entry.points }),
    isYou ? t.ranking.premium.rowA11yYou : null,
    trendA11y,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, isYou && styles.rowYou]}
    >
      <View style={[styles.positionBadge, tier === 'gold' && styles.positionBadgeGold]}>
        {medal ? (
          <Ionicons name="medal" size={18} color={medal} />
        ) : (
          <AppText variant="bodyStrong" color={appDs.text}>
            {entry.position}
          </AppText>
        )}
      </View>

      <UserAvatar
        name={entry.name}
        imageUrl={entry.avatarUrl}
        size={44}
        highlight={isYou}
      />

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.nameText}>
            {entry.name}
          </AppText>
          {isYou ? (
            <View style={styles.youChip}>
              <AppText variant="label" color={appDs.secondary}>
                {t.ranking.premium.youChip}
              </AppText>
            </View>
          ) : null}
        </View>
        {typeof entry.betsCount === 'number' ? (
          <AppText variant="caption" color={appDs.textMuted}>
            {entry.betsCount} {t.ranking.bets}
          </AppText>
        ) : null}
      </View>

      <View
        style={[
          styles.trendChip,
          trendTone === 'up' && styles.trendChipUp,
          trendTone === 'down' && styles.trendChipDown,
          trendTone === 'neutral' && styles.trendChipNeutral,
        ]}
      >
        <AppText
          variant="bodyStrong"
          color={
            trendTone === 'up'
              ? appDs.primary
              : trendTone === 'down'
                ? appDs.danger
                : appDs.textMuted
          }
          style={styles.trendText}
        >
          {trendLabel}
        </AppText>
      </View>

      <View style={styles.pointsBox}>
        <AppText
          variant="title"
          color={tier === 'gold' ? appDs.gold : appDs.text}
          style={styles.pointsValue}
        >
          {entry.points}
        </AppText>
        <AppText variant="caption" color={appDs.textMuted}>
          {t.ranking.pointsSuffix}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: appDs.surface,
    borderWidth: 1,
    borderColor: appDs.border,
  },
  rowYou: {
    backgroundColor: appDs.secondarySoft,
    borderColor: appDs.secondary,
  },
  positionBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: appDs.surfaceElevated,
  },
  positionBadgeGold: {
    backgroundColor: appDs.goldSoft,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  nameText: {
    flexShrink: 1,
  },
  youChip: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(168, 85, 247, 0.22)',
    borderWidth: 1,
    borderColor: appDs.secondary,
  },
  trendChip: {
    minWidth: 48,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendChipUp: {
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
  },
  trendChipDown: {
    backgroundColor: appDs.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  trendChipNeutral: {
    backgroundColor: appDs.surfaceElevated,
    borderWidth: 1,
    borderColor: appDs.border,
  },
  trendText: {
    fontSize: 12,
    lineHeight: 16,
  },
  pointsBox: {
    alignItems: 'flex-end',
    minWidth: 52,
  },
  pointsValue: {
    fontSize: 20,
    lineHeight: 24,
  },
});

export const RankRow = memo(RankRowInner);
