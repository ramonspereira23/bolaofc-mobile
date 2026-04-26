import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { env } from '../../../src/lib/env';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../../src/auth';
import { ShellProfileAvatarTrailing } from '../../../src/components/AppShellHeader';
import { Screen } from '../../../src/components/Screen';
import { AppText, StatusPill, TabSwitcher, UserAvatar } from '../../../src/components/ui';
import { Pressable } from '../../../src/components/ui/RNPressable';
import {
  FREE_TIER_MAX_GROUP_MEMBERS,
  groupsApi,
  useActiveGroup,
  useGroupMembers,
  useLeaveGroup,
} from '../../../src/features/groups';
import type { Group, GroupMember } from '../../../src/features/groups';
import { GroupHeroCard } from '../../../src/features/groups/components';
import { useHomeStats } from '../../../src/features/home';
import { premiumHome as H } from '../../../src/features/home/premiumHomeTokens';
import { fmt, t } from '../../../src/i18n/pt-BR';
import { getApiErrorMessage, isApiError } from '../../../src/lib/api';
import { haptics } from '../../../src/lib/haptics';
import { appDs, radius, spacing, typography } from '../../../src/theme';

type State =
  | { status: 'loading' }
  | { status: 'ok'; group: Group }
  | { status: 'error'; message: string };

type TabId = 'overview' | 'members' | 'invite';

interface AuthUserWithPlan {
  plan?: string | null;
}

export default function GroupDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const isPro = ((user as unknown as AuthUserWithPlan | null)?.plan ?? '').toString().toLowerCase() === 'pro';
  const { activeGroupId, setActiveGroup } = useActiveGroup();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [tab, setTab] = useState<TabId>('overview');
  const { run: runLeave, loading: leaving } = useLeaveGroup();
  const members = useGroupMembers(id ?? null);
  const homeStats = useHomeStats({ groupId: id ?? null });

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const group = await groupsApi.getById(id);
      setState({ status: 'ok', group });
    } catch (err) {
      const message = isApiError(err) ? getApiErrorMessage(err) : 'Erro ao carregar grupo.';
      setState({ status: 'error', message });
    }
  }, [id]);

  useEffect(() => {
    setState({ status: 'loading' });
    void load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
      await Promise.all([members.refetch(), homeStats.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }, [homeStats, load, members]);

  const group = state.status === 'ok' ? state.group : null;
  const isAdmin = group?.isOwner === true || group?.isAdmin === true;
  const headerTitle = group?.name ?? (state.status === 'loading' ? 'Carregando…' : 'Grupo');
  const isGroupActive = Boolean(group && activeGroupId === group.id);
  const membersCount = useMemo(() => {
    if (!group) return undefined;
    if (typeof group.membersCount === 'number') return group.membersCount;
    if (typeof group.memberCount === 'number') return group.memberCount;
    if (members.data) return members.data.filter((m) => m.status !== 'pending').length;
    return undefined;
  }, [group, members.data]);
  const roundsCount = homeStats.data?.totalRounds;

  const onCopyCode = useCallback(async () => {
    if (!group?.inviteCode) return;
    haptics.tap();
    await Clipboard.setStringAsync(group.inviteCode);
    Alert.alert(
      t.groups.premium.codeCopied,
      fmt(t.groups.premium.codeCopiedMessageTemplate, { code: group.inviteCode }),
    );
  }, [group?.inviteCode]);

  const onShareInvite = useCallback(async () => {
    if (!group?.inviteCode) return;
    haptics.tap();
    const url = `${env.webBase}/invite/${group.inviteCode}`;
    const message = fmt(t.groups.premium.shareTemplate, {
      name: group.name,
      code: group.inviteCode,
      url,
    });
    try {
      await Share.share({ message, url, title: t.groups.premium.shareSubject });
    } catch {
      /* silencioso: usuário cancelou ou plataforma indisponível */
    }
  }, [group?.inviteCode, group?.name]);

  const onRegenerateCode = useCallback(() => {
    if (!group) return;
    Alert.alert(
      t.groups.premium.regenerateTitle,
      t.groups.premium.regenerateBody,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: 'Gerar',
          style: 'destructive',
          onPress: async () => {
            setRegenerating(true);
            try {
              const res = await groupsApi.regenerateInviteCode(group.id);
              setState((prev) =>
                prev.status === 'ok'
                  ? { ...prev, group: { ...prev.group, inviteCode: res.inviteCode } }
                  : prev,
              );
            } catch (err) {
              Alert.alert(
                'Erro',
                isApiError(err) ? getApiErrorMessage(err) : 'Não foi possível gerar um novo código.',
              );
            } finally {
              setRegenerating(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }, [group]);

  const onLeave = useCallback(() => {
    if (!group) return;
    Alert.alert(
      'Sair do grupo',
      `Tem certeza que deseja sair de "${group.name}"?`,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: async () => {
            try {
              await runLeave(group.id);
              if (activeGroupId === group.id) await setActiveGroup(null);
              router.back();
            } catch (err) {
              Alert.alert(
                'Não foi possível sair',
                isApiError(err) ? getApiErrorMessage(err) : 'Tente novamente em instantes.',
              );
            }
          },
        },
      ],
      { cancelable: true },
    );
  }, [activeGroupId, group, router, runLeave, setActiveGroup]);

  const tabItems = useMemo(
    () => [
      { id: 'overview' as TabId, label: t.groups.premium.tabs.overview },
      {
        id: 'members' as TabId,
        label: t.groups.premium.tabs.members,
        badge: members.data?.length ?? 0,
      },
      { id: 'invite' as TabId, label: t.groups.premium.tabs.invite },
    ],
    [members.data?.length],
  );

  return (
    <Screen background={H.bg} edges={{ top: false, bottom: true, left: true, right: true }} noPadding>
      <Stack.Screen options={{ title: headerTitle, headerShown: false }} />
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={({ pressed }) => [styles.topBarBack, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-back" size={18} color={H.text} />
        </Pressable>
        <View style={styles.topBarBody}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {headerTitle}
          </AppText>
          <AppText variant="caption" color={H.text2} numberOfLines={1}>
            {isAdmin
              ? t.groups.premium.overviewRoleAdmin
              : t.groups.premium.overviewRoleMember}
          </AppText>
        </View>
        <View style={styles.topBarBadge}>
          <Ionicons name="shield-checkmark-outline" size={15} color={H.primary} />
        </View>
        <ShellProfileAvatarTrailing avatarSize={38} />
      </View>
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={H.primary} />
        </View>
      ) : state.status === 'error' ? (
        <View style={styles.center}>
          <AppText variant="body" color={H.danger} style={styles.errorText}>
            {state.message}
          </AppText>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <AppText variant="bodyStrong">{t.common.back}</AppText>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={H.primary} />
          }
          showsVerticalScrollIndicator={false}
        >
          <GroupHeroCard
            group={state.group}
            isActive={isGroupActive}
            membersCount={membersCount}
            roundsCount={roundsCount}
          />

          <TabSwitcher
            items={tabItems}
            value={tab}
            onChange={(next) => setTab(next as TabId)}
            fullWidth
          />

          {tab === 'overview' ? (
            <OverviewTab
              group={state.group}
              isActive={isGroupActive}
              isAdmin={Boolean(isAdmin)}
              onSetActive={() => setActiveGroup(state.group.id)}
              homeStats={homeStats}
              onCopy={onCopyCode}
              onShare={onShareInvite}
            />
          ) : tab === 'members' ? (
            <MembersSection
              members={members.data}
              loading={members.loading}
              error={members.error}
              isAdmin={Boolean(isAdmin)}
              groupId={state.group.id}
              onChanged={members.refetch}
            />
          ) : (
            <InviteTab
              code={state.group.inviteCode ?? null}
              isAdmin={Boolean(isAdmin)}
              regenerating={regenerating}
              onCopy={onCopyCode}
              onShare={onShareInvite}
              onRegenerate={onRegenerateCode}
              memberCount={membersCount ?? 0}
              isGroupOwner={state.group.isOwner === true}
              isPro={isPro}
            />
          )}

          <Pressable
            onPress={onLeave}
            disabled={leaving}
            style={({ pressed }) => [
              styles.leaveButton,
              pressed && styles.leaveButtonPressed,
              leaving && styles.disabled,
            ]}
            accessibilityRole="button"
          >
            {leaving ? (
              <ActivityIndicator color={H.danger} />
            ) : (
              <>
                <Ionicons name="exit-outline" size={16} color={H.danger} />
                <AppText variant="bodyStrong" color={H.danger}>
                  {t.groups.premium.leaveCta}
                </AppText>
              </>
            )}
          </Pressable>
        </ScrollView>
      )}
    </Screen>
  );
}

interface OverviewTabProps {
  group: Group;
  isActive: boolean;
  isAdmin: boolean;
  onSetActive: () => void;
  homeStats: ReturnType<typeof useHomeStats>;
  onCopy: () => void;
  onShare: () => void;
}

function OverviewTab({ group, isActive, isAdmin, onSetActive, homeStats, onCopy, onShare }: OverviewTabProps) {
  const kpis = homeStats.data?.kpis ?? null;
  const currentRound = homeStats.data?.currentRound ?? null;

  const formChip = kpis
    ? buildFormChip(kpis.variation, kpis.variationDelta)
    : null;

  return (
    <View style={styles.tabBody}>
      {homeStats.loading ? (
        <View style={styles.card}>
          <ActivityIndicator color={H.primary} />
        </View>
      ) : null}

      {kpis || currentRound ? (
        <View style={styles.card}>
          <AppText variant="label">{t.home.premium.summaryTitle}</AppText>
          <View style={styles.summaryRow}>
            <SummaryMetric
              label={t.home.premium.position}
              value={kpis ? `${kpis.position}º` : '—'}
            />
            <SummaryMetric
              label={t.home.premium.points}
              value={kpis ? `${kpis.totalPoints}` : '—'}
            />
            {formChip ? (
              <View style={styles.summaryChipWrap}>
                <AppText variant="label">{t.home.premium.formLabel}</AppText>
                <StatusPill status={formChip.status} label={formChip.label} icon={formChip.icon} />
              </View>
            ) : null}
          </View>
          {currentRound ? (
            <View style={styles.roundBlock}>
              <AppText variant="label">{t.home.premium.nextRoundLabel}</AppText>
              <AppText variant="bodyStrong">
                {fmt('Rodada {n}', { n: currentRound.round })}
              </AppText>
              <AppText variant="caption" color={H.text2}>
                {currentRound.marketIsOpen
                  ? t.home.premium.marketClosesIn
                  : t.bets.marketClosed}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <AppText variant="label">Informações</AppText>
        <InfoRow label={t.groups.premium.overviewRoleLabel} value={isAdmin ? t.groups.premium.overviewRoleAdmin : t.groups.premium.overviewRoleMember} />
        {group.slug ? <InfoRow label={t.groups.premium.overviewSlug} value={group.slug} /> : null}
        {group.createdAt ? (
          <InfoRow
            label={t.groups.premium.overviewCreatedAt}
            value={new Date(group.createdAt).toLocaleDateString('pt-BR')}
          />
        ) : null}
      </View>

      {/* Card de convite — visível diretamente na aba Visão geral */}
      {group.inviteCode ? (
        <View style={styles.card}>
          <View style={styles.inviteCardHeader}>
            <Ionicons name="people-outline" size={18} color={H.primary} />
            <AppText variant="label" color={H.primary}>Convidar amigos</AppText>
          </View>
          <AppText variant="caption" color={H.text2} style={styles.inviteCardHint}>
            Compartilhe o link ou copie o código abaixo para seus amigos entrarem no grupo.
          </AppText>

          {/* Código em destaque */}
          <View style={styles.inviteCodeBox}>
            <AppText variant="title" style={styles.inviteCodeText}>{group.inviteCode}</AppText>
          </View>

          {/* Ações */}
          <View style={styles.inviteCardActions}>
            <Pressable
              accessibilityRole="button"
              onPress={onCopy}
              style={({ pressed }) => [styles.inviteActionBtn, styles.inviteActionBtnSecondary, pressed && styles.ctaPressed]}
            >
              <Ionicons name="copy-outline" size={16} color={H.text} />
              <AppText variant="bodyStrong" color={H.text}>Copiar código</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onShare}
              style={({ pressed }) => [styles.inviteActionBtn, styles.inviteActionBtnPrimary, pressed && styles.ctaPressed]}
            >
              <Ionicons name="share-social-outline" size={16} color={appDs.textOnPrimary} />
              <AppText variant="bodyStrong" color={appDs.textOnPrimary}>Compartilhar</AppText>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={onSetActive}
        disabled={isActive}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.cta,
          isActive && styles.ctaDisabled,
          pressed && !isActive && styles.ctaPressed,
        ]}
      >
        <Ionicons
          name={isActive ? 'checkmark-circle' : 'star-outline'}
          size={18}
          color={appDs.textOnPrimary}
        />
        <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
          {isActive ? t.groups.premium.activeCta : t.groups.premium.setActiveCta}
        </AppText>
      </Pressable>
    </View>
  );
}

interface InviteTabProps {
  code: string | null;
  isAdmin: boolean;
  regenerating: boolean;
  onCopy: () => void;
  onShare: () => void;
  onRegenerate: () => void;
  memberCount: number;
  isGroupOwner: boolean;
  isPro: boolean;
}

function InviteTab({
  code,
  isAdmin,
  regenerating,
  onCopy,
  onShare,
  onRegenerate,
  memberCount,
  isGroupOwner,
  isPro,
}: InviteTabProps) {
  const atFreeMemberCap =
    !isPro && isGroupOwner && memberCount >= FREE_TIER_MAX_GROUP_MEMBERS;

  return (
    <View style={styles.tabBody}>
      <View style={styles.card}>
        {atFreeMemberCap ? (
          <View style={styles.inviteLimitBanner}>
            <AppText variant="caption" color={H.orange}>
              {t.groups.premium.inviteFreeLimitBanner}
            </AppText>
          </View>
        ) : null}
        <AppText variant="label">{t.groups.premium.inviteBlockTitle}</AppText>
        {code ? (
          <View style={styles.inviteCodeRow}>
            <AppText variant="title" style={styles.inviteCode}>
              {code}
            </AppText>
          </View>
        ) : (
          <AppText variant="caption" color={H.text2}>
            Este grupo ainda não tem código de convite disponível.
          </AppText>
        )}
        <AppText variant="caption" color={H.text2}>
          {t.groups.premium.inviteBlockHint}
        </AppText>
        {code ? (
          <View style={styles.inviteActions}>
            <Pressable
              onPress={onCopy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
            >
              <Ionicons name="copy-outline" size={16} color={H.text} />
              <AppText variant="bodyStrong">{t.groups.premium.copyButton}</AppText>
            </Pressable>
            <Pressable
              onPress={onShare}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Ionicons name="share-social-outline" size={16} color={appDs.textOnPrimary} />
              <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
                {t.groups.premium.shareButton}
              </AppText>
            </Pressable>
          </View>
        ) : null}
        {isAdmin && code ? (
          <Pressable
            onPress={onRegenerate}
            disabled={regenerating}
            style={({ pressed }) => [
              styles.dangerButton,
              pressed && styles.pressed,
              regenerating && styles.disabled,
            ]}
            accessibilityRole="button"
          >
            {regenerating ? (
              <ActivityIndicator color={H.danger} />
            ) : (
              <>
                <Ionicons name="refresh" size={16} color={H.danger} />
                <AppText variant="bodyStrong" color={H.danger}>
                  {t.groups.premium.regenerateButton}
                </AppText>
              </>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function buildFormChip(
  variation: string,
  delta: number,
): { status: 'success' | 'danger' | 'info'; icon: 'trending-up' | 'trending-down' | 'remove'; label: string } {
  const v = String(variation).toUpperCase();
  if (v === 'UP') {
    return {
      status: 'success',
      icon: 'trending-up',
      label: fmt(t.home.premium.formUp, { delta: Math.abs(delta) }),
    };
  }
  if (v === 'DOWN') {
    return {
      status: 'danger',
      icon: 'trending-down',
      label: fmt(t.home.premium.formDown, { delta: -Math.abs(delta) }),
    };
  }
  return { status: 'info', icon: 'remove', label: t.home.premium.formFlat };
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText variant="caption" color={H.text3}>
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryMetric}>
      <AppText variant="label">{label}</AppText>
      <AppText variant="title" style={styles.summaryMetricValue}>
        {value}
      </AppText>
    </View>
  );
}

function MembersSection({
  members,
  loading,
  error,
  isAdmin,
  groupId,
  onChanged,
}: {
  members: GroupMember[] | null;
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  groupId: string;
  onChanged: () => Promise<void>;
}) {
  const [pendingAction, setPendingAction] = useState<{ userId: string; kind: string } | null>(null);

  const safeMembers = Array.isArray(members) ? members : [];
  const pending = useMemo(() => safeMembers.filter((m) => m.status === 'pending'), [safeMembers]); // eslint-disable-line react-hooks/exhaustive-deps
  const approved = useMemo(() => safeMembers.filter((m) => m.status !== 'pending'), [safeMembers]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = useCallback(
    async (
      member: GroupMember,
      kind: 'approve' | 'reject' | 'promote' | 'remove',
      fn: () => Promise<unknown>,
    ) => {
      setPendingAction({ userId: member.userId, kind });
      try {
        await fn();
        await onChanged();
      } catch (err) {
        Alert.alert(
          'Erro',
          isApiError(err) ? getApiErrorMessage(err) : 'Não foi possível concluir a ação.',
        );
      } finally {
        setPendingAction(null);
      }
    },
    [onChanged],
  );

  return (
    <View style={styles.tabBody}>
      <View style={styles.card}>
        <View style={styles.membersHeader}>
          <AppText variant="label">{`Membros${members ? ` (${members.length})` : ''}`}</AppText>
          {loading ? <ActivityIndicator color={H.primary} /> : null}
        </View>
        {error ? (
          <AppText variant="body" color={H.danger}>
            {error}
          </AppText>
        ) : members && members.length === 0 ? (
          <AppText variant="caption" color={H.text2}>
            Nenhum membro ainda.
          </AppText>
        ) : null}
        {isAdmin && pending.length > 0 ? (
          <View style={styles.pendingBlock}>
            <AppText variant="label" color={H.warningText}>
              Pendentes de aprovação
            </AppText>
            {pending.map((m) => (
              <View key={m.id} style={styles.memberRow}>
                <UserAvatar
                  name={m.name ?? m.email ?? '?'}
                  imageUrl={m.image}
                  size={32}
                  style={{ backgroundColor: H.surface2 }}
                />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {m.name ?? m.email ?? 'Usuário'}
                  </AppText>
                  {m.email ? (
                    <AppText variant="caption" color={H.text3}>
                      {m.email}
                    </AppText>
                  ) : null}
                </View>
                <View style={styles.memberActions}>
                  <Pressable
                    style={[styles.miniBtn, styles.miniBtnPrimary]}
                    disabled={pendingAction?.userId === m.userId}
                    onPress={() =>
                      run(m, 'approve', () =>
                        groupsApi.updateMemberStatus(groupId, m.userId, 'approved'),
                      )
                    }
                  >
                    {pendingAction?.userId === m.userId && pendingAction.kind === 'approve' ? (
                      <ActivityIndicator color={appDs.textOnPrimary} />
                    ) : (
                      <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
                        Aprovar
                      </AppText>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.miniBtn, styles.miniBtnDanger]}
                    disabled={pendingAction?.userId === m.userId}
                    onPress={() =>
                      run(m, 'reject', () =>
                        groupsApi.updateMemberStatus(groupId, m.userId, 'rejected'),
                      )
                    }
                  >
                    {pendingAction?.userId === m.userId && pendingAction.kind === 'reject' ? (
                      <ActivityIndicator color={H.danger} />
                    ) : (
                      <AppText variant="bodyStrong" color={H.danger}>
                        Rejeitar
                      </AppText>
                    )}
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {approved.map((m) => (
          <View key={m.id} style={styles.memberRow}>
            <UserAvatar
              name={m.name ?? m.email ?? '?'}
              imageUrl={m.image}
              size={32}
              style={{ backgroundColor: H.surface2 }}
            />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {m.name ?? m.email ?? 'Usuário'}
              </AppText>
              <AppText variant="caption" color={H.text3}>
                {m.role === 'admin' ? 'Administrador' : 'Membro'}
                {m.joinedAt ? ` · desde ${new Date(m.joinedAt).toLocaleDateString('pt-BR')}` : ''}
              </AppText>
            </View>
            {isAdmin && m.role !== 'admin' ? (
              <View style={styles.memberActions}>
                <Pressable
                  style={styles.iconBtn}
                  disabled={pendingAction?.userId === m.userId}
                  onPress={() => run(m, 'promote', () => groupsApi.promoteMember(groupId, m.userId))}
                  accessibilityLabel="Promover a admin"
                >
                  {pendingAction?.userId === m.userId && pendingAction.kind === 'promote' ? (
                    <ActivityIndicator color={H.primary} />
                  ) : (
                    <Ionicons name="arrow-up-circle-outline" size={20} color={H.primary} />
                  )}
                </Pressable>
                <Pressable
                  style={styles.iconBtn}
                  disabled={pendingAction?.userId === m.userId}
                  onPress={() =>
                    Alert.alert('Remover membro?', `Remover ${m.name ?? 'este membro'}?`, [
                      { text: t.common.cancel, style: 'cancel' },
                      {
                        text: 'Remover',
                        style: 'destructive',
                        onPress: () => run(m, 'remove', () => groupsApi.removeMember(groupId, m.userId)),
                      },
                    ])
                  }
                  accessibilityLabel="Remover do grupo"
                >
                  {pendingAction?.userId === m.userId && pendingAction.kind === 'remove' ? (
                    <ActivityIndicator color={H.danger} />
                  ) : (
                    <Ionicons name="trash-outline" size={20} color={H.danger} />
                  )}
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: H.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: H.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topBarBack: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: H.surface2,
    borderWidth: 1,
    borderColor: H.border,
  },
  topBarBody: { flex: 1, minWidth: 0 },
  topBarBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: H.borderStrong,
    backgroundColor: H.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  errorText: { textAlign: 'center' },
  backButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: H.surface2,
    borderRadius: radius.md,
  },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    backgroundColor: H.bg,
  },
  tabBody: { gap: spacing.md },
  card: {
    backgroundColor: H.surface,
    borderWidth: 1,
    borderColor: H.border,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    ...appDs.shadows.card,
  },
  inviteLimitBanner: {
    backgroundColor: H.warningBackground,
    borderWidth: 1,
    borderColor: H.warningText,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  summaryMetric: {
    minWidth: 72,
    gap: 2,
  },
  summaryMetricValue: { fontSize: 22 },
  summaryChipWrap: { gap: spacing.xs, minWidth: 120 },
  roundBlock: {
    marginTop: spacing.xs,
    gap: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 2,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    backgroundColor: appDs.primary,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  ctaDisabled: { backgroundColor: appDs.primaryMuted },
  ctaPressed: { backgroundColor: appDs.primaryPressed },
  inviteCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  inviteCardHint: {
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  inviteCodeBox: {
    backgroundColor: H.primaryDim,
    borderWidth: 1,
    borderColor: H.borderStrong,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  inviteCodeText: {
    fontFamily: typography.mono?.fontFamily,
    fontSize: 22,
    letterSpacing: 2,
    color: H.text,
  },
  inviteCardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inviteActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    minHeight: 44,
  },
  inviteActionBtnSecondary: {
    backgroundColor: H.primaryDim,
    borderWidth: 1,
    borderColor: H.borderStrong,
  },
  inviteActionBtnPrimary: {
    backgroundColor: appDs.primary,
  },
  inviteCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: H.primaryDim,
    borderWidth: 1,
    borderColor: H.borderStrong,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  inviteCode: {
    ...typography.mono,
    fontSize: 22,
    lineHeight: 28,
    color: H.text,
    letterSpacing: 1,
  },
  inviteActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: H.surface2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: H.border,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: appDs.primary,
    borderRadius: radius.md,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: appDs.dangerSoft,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  membersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pendingBlock: {
    borderWidth: 1,
    borderColor: H.warningText,
    borderStyle: 'dashed',
    backgroundColor: H.warningBackground,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs,
    marginVertical: spacing.xs,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: H.border,
  },
  memberActions: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  miniBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.md,
  },
  miniBtnPrimary: { backgroundColor: appDs.primary },
  miniBtnDanger: { backgroundColor: appDs.dangerSoft },
  iconBtn: {
    padding: spacing.xs,
    borderRadius: radius.md,
  },
  leaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: H.danger,
    backgroundColor: H.surface2,
    marginTop: spacing.sm,
  },
  leaveButtonPressed: { backgroundColor: H.dangerBackground },
});
