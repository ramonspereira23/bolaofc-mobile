import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Pressable as RNPressable } from '../../src/components/ui/RNPressable';

import { useAuth } from '../../src/auth';
import { AppShellHeader } from '../../src/components/AppShellHeader';
import { Screen } from '../../src/components/Screen';
import { AppButton, AppCard, AppText, SectionTitle } from '../../src/components/ui';
import { useRound } from '../../src/features/bets';
import { useActiveGroup, useMyGroups, type Group } from '../../src/features/groups';
import { useHomeStats } from '../../src/features/home';
import {
  FormChip,
  HomeHighlights,
  NextRoundCard,
  ProBanner,
  SeasonHeroCard,
  SummaryStats,
} from '../../src/features/home/components';
import { usePendingRetroactiveSummary } from '../../src/features/retroactive';
import { fmt, t } from '../../src/i18n/pt-BR';
import { env } from '../../src/lib/env';
import { haptics } from '../../src/lib/haptics';
import { appDs, radius, spacing } from '../../src/theme';

export default function HomeRoute() {
  const router = useRouter();
  const { user } = useAuth();
  const { activeGroupId, loading: loadingActive, setActiveGroup } = useActiveGroup();
  const { data: groups, loading: loadingGroups, refetch: refetchGroups } = useMyGroups();
  const activeGroup = useMemo(
    () => groups?.find((g) => g.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );
  const effectiveActiveGroupId = activeGroup?.id ?? null;
  const {
    data: stats,
    loading: loadingStats,
    refreshing,
    refetch: refetchStats,
    error: statsError,
  } = useHomeStats({ groupId: effectiveActiveGroupId });
  /** `home/stats` só envia `topMatches` (preview); total de jogos vem de `meus-palpites` na mesma rodada. */
  const {
    data: roundForMatchCount,
    refetch: refetchRoundForCount,
    setRoundNumber,
    roundNumber: loadedRoundNumber,
  } = useRound(effectiveActiveGroupId, stats?.currentRound?.round);

  const statsRoundNumber = stats?.currentRound?.round;
  useEffect(() => {
    if (typeof statsRoundNumber !== 'number') return;
    if (loadedRoundNumber === statsRoundNumber) return;
    setRoundNumber(statsRoundNumber);
  }, [loadedRoundNumber, setRoundNumber, statsRoundNumber]);
  const { data: pendingRetro, refetch: refetchRetro } = usePendingRetroactiveSummary();

  const greeting = fmt(t.home.greetingTemplate, { name: user?.name ?? 'palpiteiro' });
  const membersCount = getMemberCount(activeGroup);
  const pendingCount = pendingRetro?.totalPending ?? 0;

  useEffect(() => {
    if (loadingActive || loadingGroups) return;
    if (effectiveActiveGroupId) return;
    const firstGroupId = groups?.[0]?.id;
    if (!firstGroupId) return;
    void setActiveGroup(firstGroupId);
  }, [effectiveActiveGroupId, groups, loadingActive, loadingGroups, setActiveGroup]);

  const currentRound = stats?.currentRound;
  const kpis = stats?.kpis;
  const rankDelta = toRankDelta(kpis?.variation, kpis?.variationDelta ?? 0);
  const missingGuesses =
    currentRound?.topMatches?.filter((m) => !m.guess).length ?? 0;
  const userHasBet = currentRound ? missingGuesses === 0 : false;
  const nextKickoff = pickNextKickoff(currentRound);
  const nextRoundMatchesCount = useMemo(() => {
    const fromRound = roundForMatchCount?.matches?.length;
    if (typeof fromRound === 'number' && fromRound > 0) return fromRound;
    return currentRound?.topMatches.length ?? 0;
  }, [currentRound?.topMatches.length, roundForMatchCount?.matches?.length]);

  const onRefresh = useCallback(async () => {
    haptics.tap();
    await Promise.all([refetchStats(), refetchGroups(), refetchRetro(), refetchRoundForCount()]);
  }, [refetchStats, refetchGroups, refetchRetro, refetchRoundForCount]);

  const goToBets = useCallback(() => router.push('/(app)/bets'), [router]);
  const goToRanking = useCallback(() => router.push('/(app)/ranking'), [router]);
  const goToProfile = useCallback(() => router.push('/(app)/profile'), [router]);
  const goToGroups = useCallback(() => router.push('/(app)/groups'), [router]);
  const goToRetroactive = useCallback(() => router.push('/(app)/retroactive'), [router]);

  const isPro = false;

  return (
    <Screen
      edges={{ top: true, bottom: true, left: true, right: true }}
      noPadding
      background={appDs.background}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={appDs.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <AppShellHeader
          paddingHorizontal={0}
          badgeCount={pendingCount}
          badgeAccessibilityLabel={t.home.premium.pendingBanner}
          onAvatarPress={goToProfile}
          left={
            <>
              <AppText variant="label" color={appDs.textMuted}>
                {t.home.premium.headline}
              </AppText>
              <AppText variant="heading" style={styles.greeting} numberOfLines={1}>
                {greeting}
              </AppText>
            </>
          }
        />

        {env.useMockAuth ? (
          <View style={styles.mockBanner} accessibilityRole="alert">
            <AppText variant="caption" color={appDs.warningText}>
              {t.home.premium.mockDataBanner}
            </AppText>
          </View>
        ) : null}

        {effectiveActiveGroupId ? (
          <SeasonHeroCard
            groupName={activeGroup?.name ?? t.home.subtitle}
            groupPlan={isPro ? 'pro' : 'free'}
            isParticipating
            members={membersCount}
            rounds={stats?.totalRounds ?? null}
            onPressChangeGroup={goToGroups}
          />
        ) : null}

        {pendingCount > 0 ? (
          <AppButton
            label={
              pendingCount === 1
                ? 'Você tem 1 palpite retroativo pendente'
                : `Você tem ${pendingCount} palpites retroativos pendentes`
            }
            variant="warning"
            icon="time-outline"
            iconPosition="left"
            onPress={goToRetroactive}
            fullWidth
            style={styles.retroCta}
          />
        ) : null}

        {!loadingActive && !effectiveActiveGroupId ? (
          <HomeNoGroupState
            hasGroups={(Array.isArray(groups) ? groups : []).length > 0}
            onGoToGroups={goToGroups}
          />
        ) : null}

        {effectiveActiveGroupId ? (
          <AppCard elevated style={styles.section}>
            <View style={styles.sectionHeader}>
              <SectionTitle title={t.home.premium.summary} style={styles.flex1} />
              {rankDelta !== 0 || kpis ? <FormChip rankDelta={rankDelta} /> : null}
            </View>
            {statsError && !stats ? (
              <AppText variant="body" color={appDs.danger}>
                {statsError}
              </AppText>
            ) : (
              <SummaryStats
                position={kpis?.position ?? null}
                points={kpis?.totalPoints ?? null}
                accuracy={kpis?.aproveitamento ?? null}
                loading={loadingStats && !stats}
              />
            )}
            <AppButton
              label={t.home.premium.viewRankingFull}
              variant="secondary"
              icon="trophy-outline"
              iconPosition="right"
              onPress={goToRanking}
              fullWidth
              style={styles.sectionCta}
            />
          </AppCard>
        ) : null}

        {effectiveActiveGroupId && currentRound ? (
          <View style={styles.section}>
            <NextRoundCard
              roundLabel={buildRoundLabel(currentRound.round, stats?.totalRounds)}
              kickoffAt={nextKickoff}
              matchesCount={nextRoundMatchesCount}
              userHasBet={userHasBet}
              onPress={goToBets}
            />
          </View>
        ) : null}

        {effectiveActiveGroupId && !loadingStats && !statsError ? (
          <View style={styles.section}>
            <SectionTitle title={t.home.premium.highlightsTitle} style={styles.highlightsHeader} />
            <HomeHighlights highlights={stats?.highlights ?? null} />
          </View>
        ) : null}

        {!isPro ? (
          <View style={styles.section}>
            <ProBanner onPressUpgrade={goToProfile} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Empty state — sem grupo ativo
// ─────────────────────────────────────────────────────────────────────────────

function HomeNoGroupState({
  hasGroups,
  onGoToGroups,
}: {
  hasGroups: boolean;
  onGoToGroups: () => void;
}) {
  return (
    <View style={noGroupStyles.wrapper}>
      {/* Ícone hero */}
      <View style={noGroupStyles.orbOuter}>
        <View style={noGroupStyles.orbInner}>
          <Ionicons name="football" size={48} color="#fff" />
        </View>
      </View>

      {/* Headline */}
      <AppText variant="heading" style={noGroupStyles.headline}>
        {hasGroups ? 'Escolha um grupo ativo' : 'Hora de palpitar com a galera!'}
      </AppText>
      <AppText variant="body" color={appDs.textSecondary} style={noGroupStyles.sub}>
        {hasGroups
          ? 'Você já tem grupos, mas nenhum está ativo. Defina um grupo para ver seus palpites e ranking.'
          : 'Crie seu grupo de amigos ou entre em um existente. A diversão começa quando o time é formado!'}
      </AppText>

      {/* Cards de ação */}
      {!hasGroups ? (
        <View style={noGroupStyles.cardsRow}>
          {/* Criar grupo */}
          <ActionCard
            icon="people"
            iconBg="rgba(22,163,74,0.18)"
            iconColor={appDs.primary}
            title="Criar grupo"
            description="Monte seu bolão e convide os amigos"
            onPress={onGoToGroups}
            primary
          />
          {/* Entrar em grupo */}
          <ActionCard
            icon="link"
            iconBg="rgba(99,102,241,0.15)"
            iconColor="#818cf8"
            title="Entrar em grupo"
            description="Recebi um convite ou código de acesso"
            onPress={onGoToGroups}
          />
        </View>
      ) : (
        <AppButton
          label="Ir para Grupos"
          variant="primary"
          icon="arrow-forward"
          iconPosition="right"
          onPress={onGoToGroups}
          fullWidth
          style={noGroupStyles.singleCta}
        />
      )}

      {/* Dica de rodapé */}
      {!hasGroups ? (
        <View style={noGroupStyles.tipRow}>
          <Ionicons name="bulb-outline" size={14} color={appDs.textMuted} />
          <AppText variant="caption" color={appDs.textMuted} style={noGroupStyles.tipText}>
            Dica: quem cria o grupo vira o admin e pode gerenciar membros e rodadas.
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function ActionCard({
  icon,
  iconBg,
  iconColor,
  title,
  description,
  onPress,
  primary = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <RNPressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        noGroupStyles.actionCard,
        primary && noGroupStyles.actionCardPrimary,
        pressed && noGroupStyles.actionCardPressed,
      ]}
    >
      <View style={[noGroupStyles.actionIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <AppText variant="bodyStrong" color={appDs.text} style={noGroupStyles.actionTitle}>
        {title}
      </AppText>
      <AppText variant="caption" color={appDs.textSecondary} style={noGroupStyles.actionDesc}>
        {description}
      </AppText>
      <View style={noGroupStyles.actionArrow}>
        <Ionicons name="arrow-forward" size={16} color={primary ? appDs.primary : appDs.textMuted} />
      </View>
    </RNPressable>
  );
}

const noGroupStyles = StyleSheet.create({
  wrapper: {
    marginTop: spacing.lg,
    gap: spacing.lg,
    alignItems: 'center',
  },
  orbOuter: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(22,163,74,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbInner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: appDs.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: appDs.primary,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  headline: {
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
  sub: {
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.sm,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  actionCard: {
    flex: 1,
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
    padding: spacing.lg,
    gap: spacing.sm,
    position: 'relative',
  },
  actionCardPrimary: {
    borderColor: 'rgba(22,163,74,0.4)',
    backgroundColor: 'rgba(22,163,74,0.06)',
  },
  actionCardPressed: {
    opacity: 0.75,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  actionTitle: {
    fontSize: 14,
  },
  actionDesc: {
    lineHeight: 18,
  },
  actionArrow: {
    marginTop: spacing.sm,
  },
  singleCta: {},
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  tipText: {
    flex: 1,
    lineHeight: 18,
  },
});

function getMemberCount(g: Group | null): number | null {
  if (!g) return null;
  const n = g.membersCount ?? g.memberCount;
  return typeof n === 'number' ? n : null;
}

function toRankDelta(variation: string | undefined, delta: number): number {
  if (!variation) return 0;
  if (variation === 'UP') return Math.abs(delta);
  if (variation === 'DOWN') return -Math.abs(delta);
  return 0;
}

function pickNextKickoff(
  round: { deadline?: string | null; topMatches: { matchDate: string }[] } | null | undefined,
): string | null {
  if (!round) return null;
  if (round.deadline) return round.deadline;
  const firstMatch = round.topMatches[0]?.matchDate;
  return firstMatch ?? null;
}

function buildRoundLabel(round: number, total?: number | null): string {
  const base = `Rodada ${round}`;
  if (typeof total === 'number' && total > 0) return `${base} · ${round}/${total}`;
  return base;
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  greeting: { marginTop: 2 },
  mockBanner: {
    marginBottom: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: appDs.warningBackground,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  retroCta: {
    marginTop: spacing.lg,
  },
  emptyCard: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  emptyBody: { lineHeight: 20 },
  emptyCta: { marginTop: spacing.sm },
  section: { marginTop: spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionCta: { marginTop: spacing.md },
  flex1: { flex: 1 },
  highlightsHeader: { marginBottom: spacing.sm },
});
