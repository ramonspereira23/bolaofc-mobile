/**
 * "Meu histórico" — placeholder inicial (Fase 07).
 *
 * Renderiza:
 * - Card de atalho para a tela de palpites retroativos (existente em
 *   `app/(app)/retroactive.tsx`).
 * - Últimos palpites da rodada atual vindos de `useHomeStats`, quando há
 *   grupo ativo definido.
 */
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Screen } from '../../../src/components/Screen';
import { AppButton, AppCard, AppText, SectionTitle } from '../../../src/components/ui';
import { useActiveGroup, useMyGroups } from '../../../src/features/groups';
import { useHomeStats } from '../../../src/features/home';
import type { HomeTopMatch } from '../../../src/features/home';
import { t } from '../../../src/i18n/pt-BR';
import { appDs, spacing } from '../../../src/theme';

export default function ProfileHistoryRoute() {
  const router = useRouter();
  const { data: groups } = useMyGroups();
  const { activeGroupId } = useActiveGroup();
  const effectiveGroupId = useMemo(
    () => groups?.find((g) => g.id === activeGroupId)?.id ?? null,
    [groups, activeGroupId],
  );

  const { data: homeStats } = useHomeStats({ groupId: effectiveGroupId ?? undefined });
  const savedGuesses = useMemo<HomeTopMatch[]>(
    () => (Array.isArray(homeStats?.currentRound?.topMatches) ? homeStats!.currentRound!.topMatches : []).filter((m) => m.guess != null),
    [homeStats?.currentRound?.topMatches],
  );

  return (
    <Screen background={appDs.background} noPadding>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <AppCard style={styles.retroCard}>
          <View style={styles.retroHeader}>
            <View style={styles.retroIcon}>
              <Ionicons name="time-outline" size={22} color={appDs.primary} />
            </View>
            <View style={styles.retroText}>
              <AppText variant="heading" color={appDs.text}>
                {t.profile.premium.history.retroactiveTitle}
              </AppText>
              <AppText variant="body" color={appDs.textSecondary} style={styles.retroBody}>
                {t.profile.premium.history.retroactiveBody}
              </AppText>
            </View>
          </View>
          <AppButton
            variant="secondary"
            fullWidth
            label={t.profile.premium.history.retroactiveCta}
            icon="arrow-forward"
            iconPosition="right"
            onPress={() => router.push('/(app)/retroactive')}
          />
        </AppCard>

        <SectionTitle
          title={t.profile.premium.history.roundTitle}
          style={styles.sectionTitle}
        />
        {savedGuesses.length === 0 ? (
          <AppCard>
            <AppText variant="body" color={appDs.textSecondary}>
              {t.profile.premium.history.roundEmpty}
            </AppText>
          </AppCard>
        ) : (
          <AppCard noPadding>
            {savedGuesses.map((match, idx) => (
              <View key={match.id}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <HistoryRow match={match} />
              </View>
            ))}
          </AppCard>
        )}
      </ScrollView>
    </Screen>
  );
}

function HistoryRow({ match }: { match: HomeTopMatch }) {
  const g = match.guess!;
  const label = `${match.homeTeam.shortName} ${g.homeScore}×${g.awayScore} ${match.awayTeam.shortName}`;
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name="football" size={16} color={appDs.primary} />
      </View>
      <View style={styles.rowBody}>
        <AppText variant="bodyStrong" color={appDs.text} numberOfLines={2}>
          {label}
        </AppText>
        <AppText variant="caption" color={appDs.textMuted} numberOfLines={1}>
          {match.homeTeam.name} · {match.awayTeam.name}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  retroCard: {
    gap: spacing.md,
  },
  retroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  retroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retroText: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  retroBody: {
    lineHeight: 20,
  },
  sectionTitle: {
    marginTop: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: appDs.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: appDs.borderStrong,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: appDs.border,
    marginHorizontal: spacing.lg,
  },
});
