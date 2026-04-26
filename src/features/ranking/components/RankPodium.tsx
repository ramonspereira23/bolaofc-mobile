/**
 * Pódio visual para os três primeiros colocados do ranking geral.
 *
 * Renderiza 2º (prata) · 1º (ouro) · 3º (bronze) com avatares e pedestais
 * proporcionais entre colunas. Só faz sentido para o escopo `general` com ao
 * menos 3 entradas — o componente consome a fatia externa.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppText, UserAvatar } from '../../../components/ui';
import { t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing } from '../../../theme';
import type { LeaderboardEntry } from '../types';

export interface RankPodiumProps {
  first: LeaderboardEntry;
  second: LeaderboardEntry;
  third: LeaderboardEntry;
  myUserId?: string | null;
}

interface Slot {
  entry: LeaderboardEntry;
  tone: 'gold' | 'silver' | 'bronze';
  label: string;
  showCrown: boolean;
}

const AVATAR_SIZE = 56;
const PEDESTAL_HEIGHT = 52;

function Pedestal({ slot, myUserId }: { slot: Slot; myUserId?: string | null }) {
  const { entry, tone, label, showCrown } = slot;
  const isYou = Boolean(myUserId && entry.userId === myUserId);
  const accentColor =
    tone === 'gold' ? appDs.gold : tone === 'silver' ? '#cbd5e1' : '#fb923c';
  const softBg =
    tone === 'gold'
      ? appDs.goldSoft
      : tone === 'silver'
        ? 'rgba(148, 163, 184, 0.18)'
        : 'rgba(251, 146, 60, 0.18)';

  return (
    <View style={styles.column}>
      <View style={styles.avatarWrap}>
        {showCrown ? (
          <View style={styles.crownWrap}>
            <Ionicons name="medal" size={16} color={accentColor} />
          </View>
        ) : (
          <View style={styles.crownSpacer} />
        )}
        <UserAvatar
          name={entry.name}
          imageUrl={entry.avatarUrl}
          size={AVATAR_SIZE}
          highlight={isYou}
          style={{
            borderWidth: 2,
            borderColor: isYou ? appDs.secondary : accentColor,
            backgroundColor: isYou ? 'rgba(168, 85, 247, 0.22)' : softBg,
          }}
        />
      </View>

      <AppText
        variant="bodyStrong"
        numberOfLines={1}
        ellipsizeMode="tail"
        style={styles.name}
      >
        {entry.name}
      </AppText>
      <AppText variant="caption" color={appDs.textMuted} style={styles.pointsLine}>
        {entry.points} {t.ranking.pointsSuffix}
      </AppText>

      <View
        style={[
          styles.pedestal,
          { height: PEDESTAL_HEIGHT, backgroundColor: softBg, borderColor: accentColor },
        ]}
      >
        <AppText variant="title" color={accentColor} style={styles.pedestalNumber}>
          {entry.position}
        </AppText>
        <AppText variant="label" color={accentColor} style={styles.pedestalLabel}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

export function RankPodium({ first, second, third, myUserId }: RankPodiumProps) {
  const slots: Slot[] = [
    { entry: second, tone: 'silver', label: t.ranking.premium.top2, showCrown: false },
    { entry: first, tone: 'gold', label: t.ranking.premium.top1, showCrown: true },
    { entry: third, tone: 'bronze', label: t.ranking.premium.top3, showCrown: false },
  ];

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={`Pódio: 1º ${first.name}, 2º ${second.name}, 3º ${third.name}`}
      style={styles.wrap}
    >
      {slots.map((slot) => (
        <Pedestal key={slot.entry.userId} slot={slot} myUserId={myUserId} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  column: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.xs,
  },
  avatarWrap: {
    alignItems: 'center',
    gap: 4,
    minHeight: 22 + AVATAR_SIZE,
  },
  crownWrap: {
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  crownSpacer: {
    height: 22,
  },
  name: {
    textAlign: 'center',
    width: '100%',
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: 2,
  },
  pointsLine: {
    marginTop: -2,
  },
  pedestal: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
  },
  pedestalNumber: {
    fontSize: 20,
    lineHeight: 24,
  },
  pedestalLabel: {
    marginTop: 0,
  },
});
