import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../src/auth';
import { ActiveGroupSwitcher } from '../../src/components/ActiveGroupSwitcher';
import { ShellProfileAvatarTrailing } from '../../src/components/AppShellHeader';
import { Screen } from '../../src/components/Screen';
import { Skeleton } from '../../src/components/Skeleton';
import { AppButton, AppText, TabSwitcher, type TabSwitcherItem } from '../../src/components/ui';
import { Pressable } from '../../src/components/ui/RNPressable';
import { useActiveGroup, useMyGroups } from '../../src/features/groups';
import { premiumHome as H } from '../../src/features/home/premiumHomeTokens';
import { useLeaderboard } from '../../src/features/ranking';
import type { LeaderboardEntry, LeaderboardScope } from '../../src/features/ranking';
import { RankPodium, RankRow } from '../../src/features/ranking/components';
import { fmt, t } from '../../src/i18n/pt-BR';
import { track } from '../../src/lib/analytics';
import { haptics } from '../../src/lib/haptics';
import { appDs, radius, spacing, typography } from '../../src/theme';

function RankingProShim() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: H.goldSoft }]} />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: 'transparent',
            borderWidth: 1,
            borderColor: H.gold,
            borderRadius: radius.xl,
          },
        ]}
      />
    </View>
  );
}

export default function RankingRoute() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { activeGroupId, loading: loadingActive } = useActiveGroup();
  const { data: groups } = useMyGroups();

  const activeGroup = useMemo(
    () => groups?.find((g) => g.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );
  const effectiveActiveGroupId = activeGroup?.id ?? null;

  const [scope, setScope] = useState<LeaderboardScope>('general');
  const { leaderboard, loading, refreshing, error, notAvailable, refetch } = useLeaderboard(
    effectiveActiveGroupId,
    { scope },
  );

  const showEmpty = !loadingActive && !effectiveActiveGroupId;
  const listBottomPad = insets.bottom + spacing.xxxl;

  const onRefresh = useCallback(async () => {
    haptics.tap();
    await refetch();
  }, [refetch]);

  useEffect(() => {
    if (effectiveActiveGroupId && leaderboard) {
      track('ranking_viewed', { groupId: effectiveActiveGroupId, scope });
    }
  }, [effectiveActiveGroupId, leaderboard, scope]);

  const myEntry = useMemo(() => {
    if (!leaderboard || !user?.id) return null;
    return leaderboard.entries.find((e) => e.userId === user.id) ?? null;
  }, [leaderboard, user?.id]);

  const tabItems = useMemo<TabSwitcherItem[]>(
    () => [
      { id: 'general', label: t.ranking.premium.tabs.general },
      { id: 'round', label: t.ranking.premium.tabs.round },
    ],
    [],
  );

  const handleScopeChange = useCallback((id: string) => {
    if (id === 'general' || id === 'round') {
      setScope(id);
    }
  }, []);

  const podiumEntries = useMemo(() => {
    if (!leaderboard || scope !== 'general') return null;
    if (leaderboard.entries.length < 3) return null;
    const [first, second, third] = leaderboard.entries;
    return { first, second, third };
  }, [leaderboard, scope]);

  const restEntries = useMemo<LeaderboardEntry[]>(() => {
    if (!leaderboard) return [];
    if (podiumEntries) return leaderboard.entries.slice(3);
    return leaderboard.entries;
  }, [leaderboard, podiumEntries]);

  const listHeaderBelow = useMemo(() => {
    if (!leaderboard) return null;
    return (
      <RankingListHeaderBelowTabs
        myEntry={myEntry}
        podiumEntries={podiumEntries}
        myUserId={user?.id ?? null}
      />
    );
  }, [leaderboard, myEntry, podiumEntries, user?.id]);

  return (
    <Screen edges={{ top: showEmpty, bottom: false, left: true, right: true }} noPadding background={H.bg}>
      {showEmpty ? (
        <>
          <View style={styles.shellHeaderAvatarBar}>
            <ShellProfileAvatarTrailing avatarSize={40} />
          </View>
          <EmptyActiveGroup />
        </>
      ) : (
        <View style={styles.mainColumn}>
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
          <View style={styles.chromeBelowHero}>
            <Text style={styles.rankingScreenTitle}>{t.ranking.title}</Text>
            <View
              style={styles.tabsWrap}
              accessibilityLabel={`${t.ranking.premium.tabs.general}, ${t.ranking.premium.tabs.round}`}
            >
              <TabSwitcher
                items={tabItems}
                value={scope}
                onChange={handleScopeChange}
                fullWidth
              />
            </View>
          </View>

          {error ? (
            <View style={styles.errorWrapFlex}>
              <Ionicons name="alert-circle-outline" size={32} color={H.danger} />
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                onPress={() => {
                  haptics.tap();
                  void refetch();
                }}
                style={({ pressed }) => [styles.retryBtn, pressed && styles.pressedSoft]}
                accessibilityRole="button"
                accessibilityLabel={t.ranking.premium.rowA11yRetry}
              >
                <Text style={styles.retryBtnText}>{t.common.retry}</Text>
              </Pressable>
            </View>
          ) : null}

          {!error && loading && !leaderboard && !notAvailable ? (
            <View style={styles.skeletonWrapFlex}>
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton
                  key={i}
                  height={72}
                  borderRadius={radius.lg}
                  baseColor={H.surface2}
                  style={{ marginBottom: spacing.sm }}
                />
              ))}
            </View>
          ) : null}

          {!error && notAvailable ? (
            <View style={styles.roundPlaceholder} pointerEvents="box-none">
              <RoundNotAvailable />
            </View>
          ) : null}

          {!error && !notAvailable && leaderboard && leaderboard.entries.length === 0 ? (
            <View style={styles.emptyWithHeader}>
              <View style={styles.emptyWithHeaderInner}>
                <RankingListHeaderBelowTabs myEntry={null} podiumEntries={null} myUserId={user?.id ?? null} />
                <EmptyLeaderboard />
              </View>
            </View>
          ) : null}

          {!error && !notAvailable && leaderboard && leaderboard.entries.length > 0 ? (
            <FlatList
              style={styles.listFlex}
              data={restEntries}
              keyExtractor={(item) => item.userId}
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              windowSize={8}
              removeClippedSubviews={Platform.OS === 'android'}
              ListHeaderComponent={
                <>
                  {listHeaderBelow}
                  <View style={{ height: spacing.sm }} />
                </>
              }
              contentContainerStyle={[styles.listContent, { paddingBottom: listBottomPad }]}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={H.primary}
                  accessibilityLabel={t.ranking.premium.refreshA11y}
                />
              }
              renderItem={({ item }) => (
                <RankRow entry={item} isYou={item.userId === user?.id} />
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              showsVerticalScrollIndicator={false}
            />
          ) : null}
        </View>
      )}
    </Screen>
  );
}

interface RankingListHeaderBelowTabsProps {
  myEntry: LeaderboardEntry | null;
  podiumEntries: { first: LeaderboardEntry; second: LeaderboardEntry; third: LeaderboardEntry } | null;
  myUserId: string | null;
}

function RankingListHeaderBelowTabs({ myEntry, podiumEntries, myUserId }: RankingListHeaderBelowTabsProps) {
  const router = useRouter();
  return (
    <View style={styles.listHeaderBlock}>
      {podiumEntries ? (
        <View style={styles.podiumWrap}>
          <RankPodium
            first={podiumEntries.first}
            second={podiumEntries.second}
            third={podiumEntries.third}
            myUserId={myUserId}
          />
        </View>
      ) : null}

      {myEntry ? (
        <View style={styles.youStrip}>
          <Ionicons name="navigate-circle" size={18} color={H.primary} />
          <Text style={styles.youStripText}>
            {fmt(t.ranking.premium.yourRankLine, { pos: myEntry.position, pts: myEntry.points })}
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => router.navigate('/(app)/profile')}
        style={({ pressed }) => [styles.proBanner, pressed && styles.pressedSoft]}
      >
        <RankingProShim />
        <View style={styles.proBannerInner}>
          <View style={styles.proBannerLeft}>
            <Text style={styles.proBannerKicker}>{t.home.premium.proBannerTitle}</Text>
            <Text style={styles.proBannerBody}>{t.home.premium.proBannerBody}</Text>
          </View>
          <View style={styles.proBannerCta}>
            <Text style={styles.proBannerCtaText}>{t.home.premium.proBannerCta}</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

function RoundNotAvailable() {
  return (
    <View style={styles.roundSoonInner}>
      <View style={styles.emptyOrb}>
        <Ionicons name="time-outline" size={44} color={H.purple} />
      </View>
      <Text style={styles.emptyTitle}>{t.ranking.premium.roundNotAvailable.title}</Text>
      <Text style={styles.emptyText}>{t.ranking.premium.roundNotAvailable.body}</Text>
    </View>
  );
}

function EmptyActiveGroup() {
  const router = useRouter();
  return (
    <View style={styles.centered}>
      <View style={styles.emptyOrb}>
        <Ionicons name="trophy-outline" size={44} color={H.primary} />
      </View>
      <Text style={styles.emptyTitle}>{t.bets.emptyTitle}</Text>
      <Text style={styles.emptyText}>{t.bets.emptyText}</Text>
      <AppButton
        label={t.ranking.premium.goGroups}
        icon="arrow-forward"
        iconPosition="right"
        onPress={() => router.navigate('/(app)/groups')}
      />
    </View>
  );
}

function EmptyLeaderboard() {
  const router = useRouter();
  return (
    <View style={styles.centeredFlat}>
      <View style={styles.emptyOrb}>
        <Ionicons name="podium-outline" size={44} color={H.purple} />
      </View>
      <Text style={styles.emptyTitle}>{t.ranking.emptyTitle}</Text>
      <Text style={styles.emptyText}>{t.ranking.emptyText}</Text>
      <AppButton
        label={t.ranking.premium.goBets}
        icon="arrow-forward"
        iconPosition="right"
        variant="secondary"
        onPress={() => router.navigate('/(app)/bets')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mainColumn: {
    flex: 1,
  },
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
    zIndex: 2,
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
  chromeBelowHero: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    backgroundColor: H.bg,
    zIndex: 2,
  },
  rankingScreenTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: H.text,
    marginBottom: spacing.xs,
  },
  listFlex: {
    flex: 1,
  },
  skeletonWrapFlex: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  errorWrapFlex: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  roundPlaceholder: {
    flex: 1,
    minHeight: 0,
    justifyContent: 'center',
    alignItems: 'stretch',
  },
  roundSoonInner: {
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    maxWidth: 360,
  },
  emptyWithHeader: {
    flex: 1,
    minHeight: 0,
  },
  emptyWithHeaderInner: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  tabsWrap: {
    marginTop: 0,
    width: '100%',
    minHeight: 48,
    justifyContent: 'center',
  },
  podiumWrap: {
    marginTop: spacing.sm,
  },
  listHeaderBlock: {
    width: '100%',
  },
  youStrip: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: H.surface2,
    borderWidth: 1,
    borderColor: H.border,
  },
  youStripText: {
    flex: 1,
    ...typography.body,
    color: H.text,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 20,
  },
  proBanner: {
    marginTop: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: H.gold,
  },
  proBannerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
    backgroundColor: 'rgba(18, 24, 33, 0.92)',
  },
  proBannerLeft: { flex: 1 },
  proBannerKicker: {
    fontSize: 11,
    fontWeight: '900',
    color: H.gold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  proBannerBody: { marginTop: spacing.xs, fontSize: 13, color: H.text2, lineHeight: 18 },
  proBannerCta: {
    backgroundColor: H.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
  },
  proBannerCtaText: { color: '#0b0f14', fontWeight: '900', fontSize: 11 },
  listContent: {
    paddingHorizontal: spacing.lg,
  },
  separator: {
    height: spacing.sm,
  },
  errorText: {
    ...typography.body,
    color: H.danger,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: H.surface2,
    borderWidth: 1,
    borderColor: H.border,
  },
  retryBtnText: {
    color: H.primary,
    fontWeight: '800',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  centeredFlat: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxl,
    gap: spacing.sm,
  },
  emptyOrb: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: H.surface,
    borderWidth: 1,
    borderColor: H.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    ...typography.heading,
    textAlign: 'center',
    color: H.text,
  },
  emptyText: {
    ...typography.body,
    color: H.text2,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    backgroundColor: H.primary,
    borderRadius: radius.md,
  },
  emptyCtaText: {
    color: '#052e13',
    fontWeight: '800',
    fontSize: 15,
  },
  emptyCtaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    backgroundColor: H.surface,
    borderWidth: 1,
    borderColor: H.borderStrong,
    borderRadius: radius.md,
  },
  emptyCtaSecondaryText: {
    color: H.primary,
    fontWeight: '800',
    fontSize: 15,
  },
  pressedSoft: {
    opacity: 0.88,
  },
});
