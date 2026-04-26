import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActiveGroupSwitcher } from '../../src/components/ActiveGroupSwitcher';
import { ShellProfileAvatarTrailing } from '../../src/components/AppShellHeader';
import { Screen } from '../../src/components/Screen';
import { Skeleton } from '../../src/components/Skeleton';
import { useToast } from '../../src/components/Toast';
import {
  AppButton,
  AppText,
  TabSwitcher,
  type TabSwitcherItem,
} from '../../src/components/ui';
import { useRound, useSaveGuesses } from '../../src/features/bets';
import type { Match, Round } from '../../src/features/bets';
import {
  MarketCountdownCard,
  MatchCard,
  RoundBar,
  type MatchCardStatus,
} from '../../src/features/bets/components';
import { useActiveGroup, useMyGroups } from '../../src/features/groups';
import { usePendingRetroactiveSummary } from '../../src/features/retroactive';
import { fmt, t } from '../../src/i18n/pt-BR';
import { track } from '../../src/lib/analytics';
import { haptics } from '../../src/lib/haptics';
import { configureListAnimation } from '../../src/lib/ui/layoutAnimation';
import { appDs, radius, spacing, typography } from '../../src/theme';

interface DraftsMap {
  [matchId: string]: { home: string; away: string };
}

type Filter = 'all' | 'missing' | 'mine';

function toDraftsFromRound(round: Round | null): DraftsMap {
  if (!round) return {};
  const drafts: DraftsMap = {};
  for (const m of round.matches) {
    const existing = round.bets.find((b) => b.matchId === m.id);
    drafts[m.id] = {
      home: existing?.homeScore != null ? String(existing.homeScore) : '',
      away: existing?.awayScore != null ? String(existing.awayScore) : '',
    };
  }
  return drafts;
}

function isValidScore(value: string): boolean {
  if (value.trim() === '') return false;
  if (!/^[0-9]+$/.test(value.trim())) return false;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 99;
}

function getMatchStatus(
  match: Match,
  draft: { home: string; away: string },
  hasSavedGuess: boolean,
): MatchCardStatus {
  if (!match.market.isOpen) return 'locked';
  const { home, away } = draft;
  if (home === '' && away === '') return hasSavedGuess ? 'saved' : 'pending';
  if (home === '' || away === '') return 'incomplete';
  if (!isValidScore(home) || !isValidScore(away)) return 'invalid';
  return 'saved';
}

function getSavedMap(round: Round | null): Record<string, boolean> {
  if (!round) return {};
  const m: Record<string, boolean> = {};
  for (const b of round.bets) {
    if (b.homeScore != null && b.awayScore != null) m[b.matchId] = true;
  }
  return m;
}

export default function BetsRoute() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { activeGroupId, loading: activeLoading } = useActiveGroup();
  const { data: groups } = useMyGroups();
  const activeGroup = groups?.find((g) => g.id === activeGroupId) ?? null;
  const effectiveActiveGroupId = activeGroup?.id ?? null;
  const {
    data: round,
    loading,
    error,
    refetch,
    roundNumber,
    setRoundNumber,
  } = useRound(effectiveActiveGroupId, undefined);
  const { save, saving, error: saveError, success, reset } = useSaveGuesses();
  const { data: pendingRetro } = usePendingRetroactiveSummary();
  const toast = useToast();

  const pendingForActiveGroup = useMemo(() => {
    if (!effectiveActiveGroupId || !pendingRetro) return 0;
    return (
      pendingRetro.groups.find((g) => g.groupId === effectiveActiveGroupId)?.pendingCount ?? 0
    );
  }, [effectiveActiveGroupId, pendingRetro]);

  const [drafts, setDrafts] = useState<DraftsMap>({});
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    setDrafts(toDraftsFromRound(round));
  }, [round]);

  useEffect(() => {
    if (success) {
      toast.success(t.bets.savedBanner);
      haptics.success();
      const id = setTimeout(() => reset(), 3000);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [success, reset, toast]);

  useEffect(() => {
    if (saveError) {
      toast.error(saveError);
      haptics.error();
    }
  }, [saveError, toast]);

  useEffect(() => {
    if (effectiveActiveGroupId && round?.number) {
      track('round_viewed', { groupId: effectiveActiveGroupId, round: round.number });
    }
  }, [effectiveActiveGroupId, round?.number]);

  const onRefresh = useCallback(async () => {
    haptics.tap();
    await refetch();
  }, [refetch]);

  const goToRetroactive = useCallback(() => router.push('/(app)/retroactive'), [router]);
  const goToRoundMatrix = useCallback(() => {
    if (!effectiveActiveGroupId) return;
    const targetRound = round?.number ?? roundNumber;
    const params = new URLSearchParams();
    params.set('groupId', effectiveActiveGroupId);
    if (targetRound) params.set('round', String(targetRound));
    router.push(`/(app)/round?${params.toString()}`);
  }, [effectiveActiveGroupId, round?.number, roundNumber, router]);

  const setScore = useCallback(
    (matchId: string, side: 'home' | 'away', value: string) => {
      const sanitized = value.replace(/[^0-9]/g, '').slice(0, 2);
      setDrafts((prev) => ({
        ...prev,
        [matchId]: {
          home: prev[matchId]?.home ?? '',
          away: prev[matchId]?.away ?? '',
          [side]: sanitized,
        },
      }));
    },
    [],
  );

  const savedMap = useMemo(() => getSavedMap(round), [round]);
  const openMatches = useMemo(
    () => (Array.isArray(round?.matches) ? round!.matches : []).filter((m) => m.market.isOpen),
    [round],
  );

  const matchStatuses = useMemo(() => {
    const map: Record<string, MatchCardStatus> = {};
    for (const m of (Array.isArray(round?.matches) ? round!.matches : [])) {
      const d = drafts[m.id] ?? { home: '', away: '' };
      map[m.id] = getMatchStatus(m, d, Boolean(savedMap[m.id]));
    }
    return map;
  }, [round, drafts, savedMap]);

  const visibleMatches = useMemo(() => {
    const list = round?.matches ?? [];
    if (filter === 'all') return list;
    return list.filter((m) => {
      const status = matchStatuses[m.id];
      if (filter === 'missing') return status === 'pending';
      if (filter === 'mine') return status === 'saved';
      return true;
    });
  }, [round, filter, matchStatuses]);

  const missingCount = useMemo(
    () => (round?.matches ?? []).filter((m) => matchStatuses[m.id] === 'pending').length,
    [round, matchStatuses],
  );

  const firstKickoff = useMemo<Date | null>(() => {
    const opens = openMatches
      .map((m) => new Date(m.market.closesAt ?? m.kickoffAt).getTime())
      .filter((n) => Number.isFinite(n) && n > 0);
    if (opens.length === 0) {
      const any = (round?.matches ?? [])
        .map((m) => new Date(m.kickoffAt).getTime())
        .filter((n) => Number.isFinite(n) && n > 0);
      if (any.length === 0) return null;
      return new Date(Math.min(...any));
    }
    return new Date(Math.min(...opens));
  }, [openMatches, round]);

  const hasAnyEdit = useMemo(() => {
    if (!round) return false;
    return openMatches.some((m) => {
      const d = drafts[m.id];
      const saved = round.bets.find((b) => b.matchId === m.id);
      if (!d) return false;
      const savedHome = saved?.homeScore != null ? String(saved.homeScore) : '';
      const savedAway = saved?.awayScore != null ? String(saved.awayScore) : '';
      return d.home !== savedHome || d.away !== savedAway;
    });
  }, [round, openMatches, drafts]);

  const canSubmit = useMemo(() => {
    if (!round || !effectiveActiveGroupId || saving) return false;
    if (!hasAnyEdit) return false;
    for (const m of openMatches) {
      const d = drafts[m.id];
      if (!d) continue;
      const hasHome = d.home !== '';
      const hasAway = d.away !== '';
      if (hasHome !== hasAway) return false;
      if (hasHome && (!isValidScore(d.home) || !isValidScore(d.away))) return false;
    }
    return true;
  }, [round, effectiveActiveGroupId, saving, hasAnyEdit, openMatches, drafts]);

  const handleSave = async () => {
    if (!round || !effectiveActiveGroupId || !canSubmit) return;
    const guesses = openMatches
      .map((m) => {
        const d = drafts[m.id];
        if (!d || d.home === '' || d.away === '') return null;
        return { matchId: m.id, homeScore: Number(d.home), awayScore: Number(d.away) };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);
    if (guesses.length === 0) return;
    haptics.tap();
    try {
      await save({ groupId: effectiveActiveGroupId, roundNumber: round.number, guesses });
      track('bet_saved', {
        groupId: effectiveActiveGroupId,
        round: round.number,
        matchCount: guesses.length,
      });
    } catch {
      /* toast via effect */
    }
  };

  const filterItems = useMemo<TabSwitcherItem[]>(
    () => [
      { id: 'all', label: t.bets.premium.filters.all },
      { id: 'missing', label: t.bets.premium.filters.missing, badge: missingCount },
      { id: 'mine', label: t.bets.premium.filters.mine },
    ],
    [missingCount],
  );

  if (activeLoading) {
    return (
      <Screen edges={{ top: true, bottom: true, left: true, right: true }} background={appDs.background}>
        <View style={styles.shellFill}>
          <View style={styles.shellHeaderAvatarBar}>
            <ShellProfileAvatarTrailing avatarSize={40} />
          </View>
          <View style={[styles.center, styles.shellFill]}>
            <Skeleton width={160} height={160} borderRadius={80} baseColor={appDs.surfaceElevated} />
            <Skeleton height={18} width="50%" baseColor={appDs.surfaceElevated} />
          </View>
        </View>
      </Screen>
    );
  }

  if (!effectiveActiveGroupId) {
    return (
      <Screen edges={{ top: true, bottom: true, left: true, right: true }} background={appDs.background}>
        <View style={styles.shellFill}>
          <View style={styles.shellHeaderAvatarBar}>
            <ShellProfileAvatarTrailing avatarSize={40} />
          </View>
          <View style={[styles.center, styles.shellFill]}>
          <View style={styles.emptyOrb}>
            <Ionicons name="football-outline" size={44} color={appDs.primary} />
          </View>
          <AppText variant="heading" style={styles.emptyTitle}>
            {t.bets.emptyTitle}
          </AppText>
          <AppText variant="body" color={appDs.textSecondary} style={styles.emptyText}>
            {t.bets.emptyText}
          </AppText>
          <AppButton
            label={t.home.goToGroups}
            icon="arrow-forward"
            iconPosition="right"
            onPress={() => router.navigate('/(app)/groups')}
          />
          </View>
        </View>
      </Screen>
    );
  }

  const showSkeleton = loading && !round;

  return (
    <Screen edges={{ top: false, bottom: false, left: true, right: true }} noPadding background={appDs.background}>
      {/* Hero strip verde estreita */}
      <View style={[styles.hero, { paddingTop: insets.top + spacing.xs }]}>
        <View style={styles.heroRow}>
          <View style={styles.heroLeft}>
            <AppText variant="label" color={appDs.textOnPrimary} style={styles.heroEyebrow}>
              {t.bets.activeGroupLabel}
            </AppText>
            <AppText variant="heading" color={appDs.textOnPrimary} numberOfLines={1}>
              {activeGroup?.name ?? '—'}
            </AppText>
          </View>
          <View style={[styles.heroSwitcher, Platform.OS === 'android' && styles.heroSwitcherAndroid]}>
            <ActiveGroupSwitcher label="Grupo" tone="dark" compact={Platform.OS === 'android'} />
          </View>
          <ShellProfileAvatarTrailing appearance="onPrimary" avatarSize={40} />
        </View>
      </View>

      <FlatList<Match>
        data={showSkeleton ? [] : visibleMatches}
        keyExtractor={(item) => item.id}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + 96 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={appDs.primary}
            title=""
            accessibilityLabel={t.bets.premium.refreshA11y}
          />
        }
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <RoundBar
              roundNumber={roundNumber}
              canGoPrev={Boolean(roundNumber && roundNumber > 1 && !loading)}
              canGoNext={Boolean(roundNumber && !loading)}
              onPrev={() =>
                roundNumber && setRoundNumber(Math.max(1, roundNumber - 1))
              }
              onNext={() => roundNumber && setRoundNumber(roundNumber + 1)}
              prevA11yLabel={t.bets.previousRoundA11y}
              nextA11yLabel={t.bets.nextRoundA11y}
            />

            <AppButton
              label={t.bets.premium.roundMatrixCta}
              variant="secondary"
              icon="grid-outline"
              iconPosition="right"
              onPress={goToRoundMatrix}
              fullWidth
            />

            <TabSwitcher
              items={filterItems}
              value={filter}
              onChange={(id) => {
                configureListAnimation();
                setFilter(id as Filter);
              }}
              fullWidth
            />

            <MarketCountdownCard
              closesAt={firstKickoff}
              totalMatches={round?.matches.length ?? 0}
              missingCount={missingCount}
            />

            {pendingForActiveGroup > 0 ? (
              <AppButton
                label={
                  pendingForActiveGroup === 1
                    ? 'Você tem 1 palpite retroativo pendente'
                    : `Você tem ${pendingForActiveGroup} palpites retroativos pendentes`
                }
                variant="warning"
                icon="time-outline"
                iconPosition="left"
                onPress={goToRetroactive}
                fullWidth
                style={styles.retroCta}
              />
            ) : null}

            {showSkeleton ? (
              <View style={styles.skeletonStack}>
                <Skeleton height={140} borderRadius={radius.xl} baseColor={appDs.surfaceElevated} />
                <Skeleton height={140} borderRadius={radius.xl} baseColor={appDs.surfaceElevated} />
                <Skeleton height={140} borderRadius={radius.xl} baseColor={appDs.surfaceElevated} />
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={32} color={appDs.danger} />
                <AppText variant="body" color={appDs.danger} style={styles.errorText}>
                  {error}
                </AppText>
                <AppButton
                  label={t.common.retry}
                  variant="secondary"
                  onPress={refetch}
                />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }: ListRenderItemInfo<Match>) => {
          const status = matchStatuses[item.id] ?? 'pending';
          const d = drafts[item.id] ?? { home: '', away: '' };
          return (
            <MatchCard
              match={item}
              guess={d}
              status={status}
              onChangeGuess={(side, v) => setScore(item.id, side, v)}
            />
          );
        }}
        ListEmptyComponent={
          !showSkeleton && round && !error ? (
            <View style={styles.emptyFilter}>
              <Ionicons name="checkmark-done-outline" size={32} color={appDs.textSecondary} />
              <AppText variant="bodyStrong" color={appDs.text} style={styles.emptyFilterTitle}>
                {t.bets.premium.emptyFilterTitle}
              </AppText>
              <AppText variant="caption" color={appDs.textSecondary} style={styles.emptyFilterText}>
                {filter === 'missing'
                  ? t.bets.premium.emptyFilterMissing
                  : filter === 'mine'
                    ? t.bets.premium.emptyFilterMine
                    : t.common.empty}
              </AppText>
            </View>
          ) : null
        }
      />

      {round ? (
        <View style={styles.floatingSaveAnchor} pointerEvents="box-none">
          <View
            style={[
              styles.floatingSaveCard,
              /* Tab já fica abaixo da cena: não somar `insets.bottom` no iOS (ficava ~34px a mais). */
              { marginBottom: spacing.sm },
            ]}
          >
            <AppButton
              label={t.bets.premium.save.full}
              icon="flash-outline"
              size="lg"
              fullWidth
              onPress={handleSave}
              disabled={!canSubmit}
              loading={saving}
              style={styles.floatingSaveButton}
              accessibilityHint={fmt(t.bets.premium.market.summary, {
                total: round.matches.length,
                missing: missingCount,
              })}
            />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  shellFill: { flex: 1 },
  shellHeaderAvatarBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  hero: {
    backgroundColor: appDs.primary,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroLeft: { flex: 1, minWidth: 0 },
  heroEyebrow: {
    ...typography.label,
    color: appDs.textOnPrimary,
    opacity: 0.85,
  },
  heroSwitcher: { maxWidth: 180 },
  heroSwitcherAndroid: { maxWidth: 132 },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  headerStack: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  separator: { height: spacing.md },
  skeletonStack: { gap: spacing.md },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  emptyOrb: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { textAlign: 'center' },
  emptyText: { textAlign: 'center', paddingHorizontal: spacing.md },
  retroCta: { marginTop: 0 },
  errorBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
    padding: spacing.lg,
  },
  errorText: { textAlign: 'center' },
  emptyFilter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.xl,
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
  },
  emptyFilterTitle: { marginTop: spacing.xs },
  emptyFilterText: { textAlign: 'center' },
  /** Botão “Salvar rodada” flutuante (sem barra full-width); fica logo acima da tab bar. */
  floatingSaveAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    paddingHorizontal: spacing.lg,
    alignItems: 'stretch',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  floatingSaveCard: {
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    padding: spacing.xs,
    borderWidth: 1,
    borderColor: appDs.border,
    ...appDs.shadows.card,
  },
  floatingSaveButton: {
    minHeight: 48,
  },
});
