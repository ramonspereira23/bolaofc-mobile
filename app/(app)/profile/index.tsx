/**
 * Tela principal do perfil (Fase 07 premium).
 *
 * Layout compacto — Hero + 3 KPIs + PlanCard (somente `plan !== 'pro'`) + Menu.
 * Todo o formulário de nome/senha/privacidade foi movido para
 * `app/(app)/profile/settings.tsx`. Esta tela apenas roteia o usuário pelo menu.
 */
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../../src/auth';
import { ShellProfileAvatarTrailing } from '../../../src/components/AppShellHeader';
import { Screen } from '../../../src/components/Screen';
import { AppText } from '../../../src/components/ui';
import { useMyGroups, useActiveGroup } from '../../../src/features/groups';
import { useHomeStats } from '../../../src/features/home';
import { premiumHome as H } from '../../../src/features/home/premiumHomeTokens';
import {
  PlanCard,
  ProfileHero,
  ProfileKpis,
  ProfileMenu,
  type ProfileMenuItem,
} from '../../../src/features/profile/components';
import { t } from '../../../src/i18n/pt-BR';
import { haptics } from '../../../src/lib/haptics';
import { spacing, typography } from '../../../src/theme';

type Plan = 'free' | 'pro';

function resolveUserPlan(user: unknown): Plan {
  if (user && typeof user === 'object' && 'plan' in user) {
    const value = (user as { plan?: unknown }).plan;
    if (value === 'pro') return 'pro';
  }
  return 'free';
}

export default function ProfileIndexRoute() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const confirmLogout = useCallback(() => {
    Alert.alert(t.profile.premium.logoutConfirmTitle, t.profile.premium.logoutConfirmMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.profile.logout,
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  }, [signOut]);

  const { data: groups } = useMyGroups();
  const { activeGroupId } = useActiveGroup();
  const effectiveGroupId = useMemo(
    () => groups?.find((g) => g.id === activeGroupId)?.id ?? null,
    [groups, activeGroupId],
  );

  const {
    data: homeStats,
    loading: homeLoading,
    refreshing,
    refetch,
  } = useHomeStats({ groupId: effectiveGroupId ?? undefined });

  const plan: Plan = resolveUserPlan(user);
  const isPro = plan === 'pro';

  const kpis = homeStats?.kpis ?? null;
  const groupsCount = groups?.length ?? null;
  const betsCount = kpis?.totalPlayed ?? null;
  const accuracy = kpis?.aproveitamento ?? null;
  const kpisLoading = homeLoading && !kpis;

  const menuItems: ProfileMenuItem[] = useMemo(() => {
    const items: ProfileMenuItem[] = [
      {
        id: 'history',
        icon: 'time-outline',
        label: t.profile.premium.menu.history,
        onPress: () => router.push('/(app)/profile/history'),
      },
      {
        id: 'achievements',
        icon: 'trophy-outline',
        label: t.profile.premium.menu.achievements,
        badge: t.profile.premium.menu.badgeSoon,
        onPress: () => router.push('/(app)/profile/achievements'),
      },
      {
        id: 'editProfile',
        icon: 'person-outline',
        label: t.profile.premium.menu.editProfile,
        onPress: () => router.push('/(app)/profile/settings'),
      },
      {
        id: 'changePassword',
        icon: 'lock-closed-outline',
        label: t.profile.premium.menu.changePassword,
        onPress: () => router.push('/(app)/profile/change-password'),
      },
      {
        id: 'plan',
        icon: 'star-outline',
        label: t.profile.premium.menu.plan,
        onPress: () => router.push('/(app)/profile/plan'),
      },
      {
        id: 'logout',
        icon: 'log-out-outline',
        label: t.profile.premium.menu.logout,
        iconColor: H.danger,
        onPress: confirmLogout,
      },
    ];
    return items;
  }, [router, confirmLogout]);

  const scrollBottom = insets.bottom + spacing.xxxl;

  return (
    <Screen
      edges={{ top: true, bottom: false, left: true, right: true }}
      noPadding
      background={H.bg}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: scrollBottom }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              haptics.tap();
              void refetch();
            }}
            tintColor={H.primary}
            enabled={Boolean(effectiveGroupId)}
            accessibilityLabel={t.profile.premium.refreshA11y}
          />
        }
      >
        <View style={styles.padH}>
          <View style={styles.profileHeadRow}>
            <View style={styles.profileHeadTitles}>
              <AppText variant="label" style={styles.eyebrow}>
                {t.profile.premium.eyebrow}
              </AppText>
              <AppText variant="display" style={styles.title}>
                {t.profile.title}
              </AppText>
            </View>
            <ShellProfileAvatarTrailing avatarSize={44} />
          </View>
          <AppText variant="body" style={styles.subtitle}>
            {t.profile.premium.heroHint}
          </AppText>

          <View style={styles.heroBlock}>
            <ProfileHero
              name={user?.name ?? '—'}
              email={user?.email ?? '—'}
              avatarUrl={user?.image ?? null}
              plan={plan}
            />
          </View>

          <View style={styles.kpisBlock}>
            <ProfileKpis
              groups={groupsCount}
              bets={betsCount}
              accuracy={accuracy}
              loading={kpisLoading}
            />
          </View>

          {!isPro ? (
            <View style={styles.planBlock}>
              <PlanCard onPressCta={() => router.push('/(app)/profile/plan')} />
            </View>
          ) : null}

          <View style={styles.menuBlock}>
            <ProfileMenu items={menuItems} />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: spacing.md,
  },
  padH: {
    paddingHorizontal: spacing.lg,
  },
  profileHeadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  profileHeadTitles: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    ...typography.label,
    color: H.text3,
  },
  title: {
    marginTop: spacing.xs,
  },
  subtitle: {
    marginTop: spacing.xs,
    color: H.text2,
    lineHeight: 22,
  },
  heroBlock: {
    marginTop: spacing.lg,
  },
  kpisBlock: {
    marginTop: spacing.md,
  },
  planBlock: {
    marginTop: spacing.md,
  },
  menuBlock: {
    marginTop: spacing.md,
  },
});
