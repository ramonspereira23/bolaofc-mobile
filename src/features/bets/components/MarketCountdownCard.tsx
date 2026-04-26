/**
 * Card roxo de urgência do mercado (Palpites premium).
 *
 * Mostra o countdown `1D 23H 45M` até o primeiro kickoff da rodada e o
 * resumo `N jogos · M sem palpite` abaixo. Quando o mercado já fechou
 * (ou `closesAt` é passado), o card vira vermelho sutil e exibe
 * "Mercado fechado" — sem contagem.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { fmt, t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing, typography } from '../../../theme';
import { useCountdown, formatCountdownBig } from '../../home/components/useCountdown';

export interface MarketCountdownCardProps {
  closesAt: Date | null;
  totalMatches: number;
  missingCount: number;
}

export function MarketCountdownCard({
  closesAt,
  totalMatches,
  missingCount,
}: MarketCountdownCardProps) {
  const parts = useCountdown(closesAt);
  const expired = !closesAt || !parts || parts.diffMs <= 0;

  const summary = fmt(t.bets.premium.market.summary, {
    total: totalMatches,
    missing: missingCount,
  });

  if (expired) {
    return (
      <View style={[styles.card, styles.cardClosed]}>
        <View style={styles.row}>
          <View style={[styles.iconWrap, styles.iconWrapClosed]}>
            <Ionicons name="lock-closed" size={18} color={appDs.danger} />
          </View>
          <View style={styles.body}>
            <AppText variant="label" color={appDs.danger} style={styles.label}>
              {t.bets.premium.market.closedTitle}
            </AppText>
            <AppText variant="caption" color={appDs.textSecondary} style={styles.summary}>
              {summary}
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          <Ionicons name="time" size={18} color={appDs.secondary} />
        </View>
        <View style={styles.body}>
          <AppText variant="label" color={appDs.secondary} style={styles.label}>
            {t.bets.premium.market.closesIn}
          </AppText>
          <AppText style={styles.countdown}>{formatCountdownBig(parts)}</AppText>
          <AppText variant="caption" color={appDs.textSecondary} style={styles.summary}>
            {summary}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: appDs.secondarySoft,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  cardClosed: {
    backgroundColor: appDs.dangerSoft,
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapClosed: {
    backgroundColor: 'rgba(248, 113, 113, 0.18)',
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  body: { flex: 1, minWidth: 0 },
  label: { marginBottom: 2 },
  countdown: {
    ...typography.heading,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 22,
    color: appDs.text,
    marginTop: 2,
    marginBottom: 2,
  },
  summary: { marginTop: 2 },
});
