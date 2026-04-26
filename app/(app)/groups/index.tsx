import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../../../src/auth';
import { ShellProfileAvatarTrailing } from '../../../src/components/AppShellHeader';
import { Screen } from '../../../src/components/Screen';
import { Skeleton } from '../../../src/components/Skeleton';
import { AppText, SectionTitle } from '../../../src/components/ui';
import { Pressable } from '../../../src/components/ui/RNPressable';
import {
  FREE_TIER_MAX_OWNED_GROUPS,
  groupsApi,
  useActiveGroup,
  useCreateGroup,
  useJoinGroup,
  useLeaveGroup,
  useMyGroups,
  useMyGroupsDetailed,
  useSearchGroups,
} from '../../../src/features/groups';
import type { Group, GroupSearchResult, InvitePreview } from '../../../src/features/groups';
import { CreateGroupCard, GroupListItem } from '../../../src/features/groups/components';
import { premiumHome as H } from '../../../src/features/home/premiumHomeTokens';
import { fmt, t } from '../../../src/i18n/pt-BR';
import { getApiErrorMessage, isApiError } from '../../../src/lib/api';
import { haptics } from '../../../src/lib/haptics';
import { configureListAnimation } from '../../../src/lib/ui/layoutAnimation';
import { radius, spacing } from '../../../src/theme';

type SheetMode = 'none' | 'create' | 'join' | 'search';

interface AuthUserWithPlan {
  plan?: string | null;
}

export default function GroupsRoute() {
  const router = useRouter();
  const { user } = useAuth();
  const isPro = ((user as unknown as AuthUserWithPlan | null)?.plan ?? '').toString().toLowerCase() === 'pro';
  const { data, loading, error, refetch, upsertLocal } = useMyGroups();
  const ownedGroupsCount = useMemo(
    () => (Array.isArray(data) ? data : []).filter((g) => g.isOwner === true).length,
    [data],
  );
  const canCreateGroup = isPro || ownedGroupsCount < FREE_TIER_MAX_OWNED_GROUPS;
  const { run: runCreate, loading: creating, error: createError } = useCreateGroup();
  const { run: runJoin, loading: joining, error: joinError } = useJoinGroup();
  const { run: runLeave, loading: leaving } = useLeaveGroup();
  const { data: detailedGroups } = useMyGroupsDetailed();
  const { activeGroupId, setActiveGroup } = useActiveGroup();

  const {
    results: searchResults,
    loading: searching,
    error: searchError,
    search: runSearch,
    reset: resetSearch,
  } = useSearchGroups();

  const [sheet, setSheet] = useState<SheetMode>('none');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [requestingJoinId, setRequestingJoinId] = useState<string | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onRefresh = useCallback(async () => {
    haptics.tap();
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleCreate = async () => {
    try {
      const g = await runCreate({ name, description });
      configureListAnimation();
      upsertLocal(g);
      await setActiveGroup(g.id);
      setName('');
      setDescription('');
      setSheet('none');
    } catch {
      /* createError */
    }
  };

  const handleJoin = async () => {
    try {
      const g = await runJoin({ code });
      configureListAnimation();
      upsertLocal(g);
      await setActiveGroup(g.id);
      setCode('');
      setPreview(null);
      setPreviewError(null);
      setSheet('none');
      Alert.alert(t.groups.joinedAlertTitle, fmt(t.groups.joinedAlertMessageTemplate, { name: g.name }));
    } catch {
      /* joinError */
    }
  };

  const handleLeave = useCallback(
    (group: Group) => {
      Alert.alert(
        'Sair do grupo',
        `Tem certeza que deseja sair de "${group.name}"?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Sair',
            style: 'destructive',
            onPress: async () => {
              try {
                await runLeave(group.id);
                configureListAnimation();
                if (activeGroupId === group.id) await setActiveGroup(null);
                await refetch();
              } catch (err) {
                const message = isApiError(err) ? getApiErrorMessage(err) : 'Não foi possível sair.';
                Alert.alert('Não foi possível sair', message);
              }
            },
          },
        ],
        { cancelable: true },
      );
    },
    [activeGroupId, refetch, runLeave, setActiveGroup],
  );

  const requestJoinById = useCallback(
    async (groupId: string, groupName: string) => {
      setRequestingJoinId(groupId);
      try {
        const res = await groupsApi.requestJoinById(groupId);
        Alert.alert(
          'Solicitação enviada',
          res.message ??
            `Sua solicitação para "${groupName}" foi enviada. Aguarde aprovação do administrador.`,
        );
        await refetch();
      } catch (err) {
        const message = isApiError(err)
          ? getApiErrorMessage(err)
          : 'Não foi possível solicitar entrada no grupo.';
        Alert.alert('Erro', message);
      } finally {
        setRequestingJoinId(null);
      }
    },
    [refetch],
  );

  useEffect(() => {
    if (sheet !== 'search') return;
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      void runSearch(searchQuery);
    }, 300);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery, runSearch, sheet]);

  useEffect(() => {
    if (sheet !== 'join') return;
    if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current);
    const normalized = code.trim();
    if (normalized.length < 4) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }
    previewDebounceRef.current = setTimeout(async () => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const result = await groupsApi.previewInvite(normalized);
        setPreview(result);
      } catch (err) {
        setPreview(null);
        setPreviewError(isApiError(err) ? getApiErrorMessage(err) : 'Código inválido.');
      } finally {
        setPreviewLoading(false);
      }
    }, 400);
    return () => {
      if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current);
    };
  }, [code, sheet]);

  const closeSheet = () => {
    setSheet('none');
    setPreview(null);
    setPreviewError(null);
    setSearchQuery('');
    resetSearch();
  };

  const items = useMemo<Group[]>(() => {
    const safeData = Array.isArray(data) ? data : [];
    const list = [...safeData];
    list.sort((a, b) => {
      if (a.id === activeGroupId && b.id !== activeGroupId) return -1;
      if (b.id === activeGroupId && a.id !== activeGroupId) return 1;
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
    return list;
  }, [activeGroupId, data]);
  const activeGroup = useMemo(
    () => items.find((group) => group.id === activeGroupId) ?? null,
    [activeGroupId, items],
  );
  const pendingByGroup = useMemo(() => {
    const map = new Map<string, number>();
    const safeDetailed = Array.isArray(detailedGroups) ? detailedGroups : [];
    for (const group of safeDetailed) {
      map.set(group.id, group.pendingCount ?? 0);
    }
    return map;
  }, [detailedGroups]);
  const totalMembers = useMemo(
    () =>
      items.reduce((sum, group) => {
        const n = group.membersCount ?? group.memberCount;
        if (typeof n !== 'number') return sum;
        return sum + n;
      }, 0),
    [items],
  );

  const openCreateSheet = useCallback(() => {
    setSheet('create');
    setName('');
    setDescription('');
  }, []);

  const tryOpenCreateSheet = useCallback(() => {
    if (!canCreateGroup) {
      haptics.tap();
      Alert.alert(
        t.groups.premium.freeMaxOwnedGroupsTitle,
        t.groups.premium.freeMaxOwnedGroupsBody,
        [
          { text: t.common.cancel, style: 'cancel' },
          {
            text: t.groups.premium.freeMaxOwnedGroupsCta,
            onPress: () => router.push('/(app)/profile/plan'),
          },
        ],
      );
      return;
    }
    openCreateSheet();
  }, [canCreateGroup, openCreateSheet, router]);

  const openJoinSheet = useCallback(() => {
    setSheet('join');
    setCode('');
    setPreview(null);
    setPreviewError(null);
  }, []);

  const renderEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={styles.center}>
          <Skeleton width={120} height={120} borderRadius={60} baseColor={H.surface2} />
          <View style={styles.skeletonLines}>
            <Skeleton height={16} width="70%" baseColor={H.surface2} />
            <Skeleton height={14} width="90%" baseColor={H.surface2} />
          </View>
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={40} color={H.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={refetch}
            style={styles.retryButton}
            accessibilityRole="button"
            accessibilityLabel={t.common.retry}
          >
            <Text style={styles.retryText}>{t.common.retry}</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <View style={styles.emptyOrb}>
          <Ionicons name="people-outline" size={40} color={H.primary} />
        </View>
        <Text style={styles.emptyTitle}>{t.groups.premium.emptyTitle}</Text>
        <Text style={styles.emptyText}>{t.groups.premium.emptyBody}</Text>
        <View style={styles.emptyActions}>
          <Pressable
            onPress={tryOpenCreateSheet}
            style={({ pressed }) => [styles.emptyCta, pressed && styles.pressedSoft]}
            accessibilityRole="button"
            accessibilityLabel={t.groups.premium.createGroup}
          >
            <Text style={styles.emptyCtaText}>{t.groups.premium.createGroup}</Text>
          </Pressable>
          <Pressable
            onPress={() => setSheet('search')}
            style={({ pressed }) => [styles.emptyCtaGhost, pressed && styles.pressedSoft]}
            accessibilityRole="button"
            accessibilityLabel={t.groups.premium.emptySearchA11y}
          >
            <Ionicons name="search-outline" size={16} color={H.primary} />
            <Text style={styles.emptyCtaGhostText}>{t.groups.premium.emptySearchCta}</Text>
          </Pressable>
        </View>
      </View>
    );
  }, [error, loading, refetch, tryOpenCreateSheet]);

  return (
    <Screen edges={{ top: true, bottom: true, left: true, right: true }} noPadding background={H.bg}>
      <View style={[styles.headerBlock, { paddingTop: spacing.sm }]}>
        <Text style={styles.eyebrow} numberOfLines={1}>
          {t.groups.premium.eyebrow}
        </Text>
        <View style={styles.headerTitleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {t.groups.title}
          </Text>
          <View style={styles.headerTrailing}>
            <Pressable
              onPress={() => setSheet('search')}
              style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressedSoft]}
              accessibilityRole="button"
              accessibilityLabel={t.groups.premium.searchA11y}
            >
              <Ionicons name="search-outline" size={20} color={H.text} />
            </Pressable>
            <ShellProfileAvatarTrailing avatarSize={42} style={styles.headerAvatarCluster} />
          </View>
        </View>
        <Text style={styles.subtitle} numberOfLines={2}>
          {t.groups.subtitle}
        </Text>
      </View>

      <View style={styles.summaryWrap}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryAccent} />
          <View style={styles.summaryHeader}>
            <Text style={styles.summaryTitle}>{t.groups.premium.summaryTitle}</Text>
            <View style={styles.summaryBadge}>
              <Text style={styles.summaryBadgeText}>{items.length}</Text>
            </View>
          </View>
          <View style={styles.summaryActiveRow}>
            <View style={styles.statPillIcon}>
              <Ionicons name="flag-outline" size={16} color={H.primary} />
            </View>
            <View style={styles.statPillBody}>
              <AppText variant="label" color={H.text3}>
                {t.groups.premium.statActive}
              </AppText>
              <AppText variant="heading" color={H.text} style={styles.summaryActiveName}>
                {activeGroup ? activeGroup.name : '—'}
              </AppText>
            </View>
          </View>
          <View style={styles.summaryStatsRow}>
            <StatPill icon="layers-outline" label={t.groups.premium.statGroups} value={`${items.length}`} />
            <StatPill icon="people-outline" label={t.groups.premium.statMembers} value={`${totalMembers}`} />
          </View>
          {!activeGroup ? (
            <Text style={styles.summaryFootnote}>{t.groups.premium.summaryIdle}</Text>
          ) : null}
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(g) => g.id}
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={8}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={H.primary}
            accessibilityLabel={t.groups.premium.refreshA11y}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <CreateGroupCard
              isPro={isPro}
              canCreateGroup={canCreateGroup}
              onPressCreate={tryOpenCreateSheet}
            />
            {items.length > 0 ? (
              <SectionTitle title={t.groups.premium.myGroups} style={styles.sectionTitle} />
            ) : null}
          </View>
        }
        ListEmptyComponent={renderEmpty}
        renderItem={({ item }) => {
          const pending = pendingByGroup.get(item.id) ?? 0;
          return (
            <View>
              <GroupListItem
                group={item}
                isActive={activeGroupId === item.id}
                onPress={() =>
                  router.push({ pathname: '/(app)/groups/[id]', params: { id: item.id } })
                }
                onLongPress={() => handleLeave(item)}
              />
              {pending > 0 ? (
                <View style={styles.pendingTag}>
                  <Ionicons name="time-outline" size={12} color={H.orange} />
                  <Text style={styles.pendingTagText} numberOfLines={1}>
                    {`${pending} aguardando aprovação`}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        }}
      />

      {leaving ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={H.primary} size="large" />
        </View>
      ) : null}

      {sheet !== 'none' ? (
        <Pressable
          style={styles.sheetBackdrop}
          onPress={closeSheet}
          accessibilityRole="button"
          accessibilityLabel={t.groups.premium.closeSheetA11y}
        />
      ) : null}

      {sheet !== 'none' ? (
        <View style={styles.sheet} pointerEvents="box-none">
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {sheet === 'create'
                ? t.groups.createSheetTitle
                : sheet === 'join'
                  ? t.groups.joinSheetTitle
                  : 'Buscar grupos'}
            </Text>
            <Pressable
              onPress={closeSheet}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              hitSlop={12}
            >
              <Ionicons name="close" size={24} color={H.text2} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetScroll}
          >
            {sheet === 'create' ? (
              <>
                {isPro ? (
                  <View style={styles.proUpsellInline}>
                    <Ionicons name="sparkles" size={16} color={H.gold} />
                    <Text style={styles.proUpsellText}>{t.groups.premium.createProSub}</Text>
                  </View>
                ) : (
                  <View style={styles.freeHintInline}>
                    <Ionicons name="information-circle-outline" size={18} color={H.text2} />
                    <Text style={styles.freeHintInlineText}>{t.groups.premium.createSheetFreeMemberHint}</Text>
                  </View>
                )}
                <Text style={styles.label}>{t.groups.nameLabel}</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  style={styles.input}
                  placeholder="Ex.: Brasileirão 2026"
                  placeholderTextColor={H.text3}
                  maxLength={60}
                />
                <Text style={styles.label}>{t.groups.descriptionLabel}</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  style={[styles.input, styles.inputMultiline]}
                  placeholder="Conte rapidinho do que é o grupo…"
                  placeholderTextColor={H.text3}
                  multiline
                  maxLength={160}
                />
                {createError ? <Text style={styles.errorText}>{createError}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={creating || !name.trim()}
                  onPress={handleCreate}
                  style={({ pressed }) => [
                    styles.submitButton,
                    (!name.trim() || creating) && styles.submitButtonDisabled,
                    pressed && !creating && styles.pressedSoft,
                  ]}
                >
                  {creating ? (
                    <ActivityIndicator color="#052e13" />
                  ) : (
                    <Text style={styles.submitText}>{t.groups.createSubmit}</Text>
                  )}
                </Pressable>
              </>
            ) : sheet === 'join' ? (
              <>
                <Text style={styles.label}>{t.groups.inviteCodeLabel}</Text>
                <TextInput
                  value={code}
                  onChangeText={(v) => setCode(v.toUpperCase())}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder="PALP-XXXXXX"
                  placeholderTextColor={H.text3}
                  maxLength={24}
                />
                {previewLoading ? (
                  <Text style={styles.previewLoading}>{t.groups.premium.verifyingCode}</Text>
                ) : preview ? (
                  <View style={styles.previewCard}>
                    <Ionicons name="checkmark-circle" size={20} color={H.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewName}>{preview.name}</Text>
                      <Text style={styles.previewMeta}>
                        {preview.memberCount}{' '}
                        {preview.memberCount === 1 ? t.groups.membersSingular : t.groups.membersPlural}
                      </Text>
                    </View>
                  </View>
                ) : previewError ? (
                  <Text style={styles.errorText}>{previewError}</Text>
                ) : null}
                {joinError ? <Text style={styles.errorText}>{joinError}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={joining || code.trim().length < 4 || Boolean(previewError && !preview)}
                  onPress={handleJoin}
                  style={({ pressed }) => [
                    styles.submitButton,
                    (code.trim().length < 4 || joining || Boolean(previewError && !preview)) &&
                      styles.submitButtonDisabled,
                    pressed && !joining && styles.pressedSoft,
                  ]}
                >
                  {joining ? (
                    <ActivityIndicator color="#052e13" />
                  ) : (
                    <Text style={styles.submitText}>{t.groups.joinSubmit}</Text>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={openJoinSheet}
                  style={({ pressed }) => [styles.sheetCodeLink, pressed && styles.pressedSoft]}
                  accessibilityRole="button"
                  accessibilityLabel={t.groups.premium.sheetJoinWithCodeA11y}
                >
                  <Ionicons name="link-outline" size={18} color={H.primary} />
                  <Text style={styles.sheetCodeLinkText}>{t.groups.premium.sheetJoinWithCode}</Text>
                  <Ionicons name="chevron-forward" size={18} color={H.text3} />
                </Pressable>
                <Text style={styles.label}>Buscar por nome ou slug</Text>
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  style={styles.input}
                  autoCapitalize="none"
                  placeholder="ex: palpiteiros"
                  placeholderTextColor={H.text3}
                />
                {searching ? (
                  <View style={styles.sheetLoader}>
                    <ActivityIndicator color={H.primary} />
                  </View>
                ) : searchError ? (
                  <Text style={styles.errorText}>{searchError}</Text>
                ) : (
                  <SearchResultsList
                    results={searchResults}
                    onRequestJoin={requestJoinById}
                    requestingId={requestingJoinId}
                  />
                )}
              </>
            )}
          </ScrollView>
        </View>
      ) : null}
    </Screen>
  );
}

function SearchResultsList({
  results,
  onRequestJoin,
  requestingId,
}: {
  results: GroupSearchResult[];
  onRequestJoin: (id: string, name: string) => void;
  requestingId: string | null;
}) {
  const safeResults = Array.isArray(results) ? results : [];
  if (safeResults.length === 0) {
    return <Text style={styles.noResults}>Nenhum grupo encontrado.</Text>;
  }
  return (
    <View style={styles.resultsList}>
      {safeResults.map((g) => (
        <View key={g.id} style={styles.resultRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.resultName}>{g.name}</Text>
            <Text style={styles.resultMeta}>
              {g.memberCount} {g.memberCount === 1 ? t.groups.membersSingular : t.groups.membersPlural}
            </Text>
          </View>
          {g.status === 'pending' ? (
            <Text style={styles.resultBadgeMuted}>Pendente</Text>
          ) : g.status === 'approved' ? (
            <Text style={styles.resultBadgeOk}>Você já é membro</Text>
          ) : (
            <Pressable
              onPress={() => onRequestJoin(g.id, g.name)}
              disabled={requestingId === g.id}
              style={({ pressed }) => [
                styles.joinSmall,
                pressed && styles.pressedSoft,
                requestingId === g.id && styles.joinSmallDisabled,
              ]}
            >
              {requestingId === g.id ? (
                <ActivityIndicator color="#052e13" />
              ) : (
                <Text style={styles.joinSmallText}>Solicitar</Text>
              )}
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

function StatPill({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.statPill}>
      <View style={styles.statPillIcon}>
        <Ionicons name={icon} size={16} color={H.primary} />
      </View>
      <View style={styles.statPillBody}>
        <AppText variant="label" color={H.text3}>
          {label}
        </AppText>
        <AppText variant="heading" color={H.text} numberOfLines={1} style={styles.statPillValue}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  /** Eyebrow; linha com título + busca + avatar; subtítulo abaixo. */
  headerBlock: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minWidth: 0,
  },
  headerTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: spacing.sm,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: H.text3,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 26,
    fontWeight: '800',
    color: H.text,
  },
  subtitle: {
    fontSize: 13,
    color: H.text2,
    fontWeight: '500',
  },
  headerAvatarCluster: {
    flexShrink: 0,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.lg,
    backgroundColor: H.surface2,
    borderWidth: 1,
    borderColor: H.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  summaryCard: {
    position: 'relative',
    backgroundColor: H.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: H.border,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
    shadowColor: H.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
  summaryAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: H.primary,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: H.text,
    flex: 1,
  },
  summaryBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: H.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  summaryBadgeText: {
    color: '#052e13',
    fontWeight: '900',
    fontSize: 13,
  },
  summaryActiveRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: H.surface2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.border,
    padding: spacing.sm,
  },
  summaryActiveName: {
    marginTop: 2,
    fontSize: 16,
    lineHeight: 22,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: H.surface2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.border,
    padding: spacing.sm,
  },
  statPillIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: H.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statPillBody: { flex: 1, minWidth: 0 },
  statPillValue: {
    marginTop: 2,
  },
  summaryFootnote: {
    fontSize: 12,
    color: H.text2,
    lineHeight: 17,
  },
  listContainer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  emptyContainer: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    marginTop: spacing.sm,
    paddingHorizontal: 2,
  },
  pendingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.35)',
    backgroundColor: 'rgba(251, 146, 60, 0.12)',
  },
  pendingTagText: {
    fontSize: 11,
    color: H.orange,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxxl,
  },
  skeletonLines: { width: '100%', gap: spacing.sm, marginTop: spacing.md, alignItems: 'center' },
  emptyOrb: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: H.primaryDim,
    borderWidth: 1,
    borderColor: H.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: H.text,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: H.text2,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.md,
  },
  emptyActions: {
    marginTop: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: H.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.xl,
  },
  emptyCtaText: { color: '#052e13', fontWeight: '900', fontSize: 15 },
  emptyCtaGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: H.borderStrong,
    backgroundColor: H.primaryDim,
  },
  emptyCtaGhostText: { color: H.primary, fontWeight: '800', fontSize: 13 },
  proMini: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: H.gold,
  },
  proMiniText: { fontSize: 10, fontWeight: '900', color: '#0b0f14' },
  errorText: {
    color: H.danger,
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  retryButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: H.surface2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.border,
    marginTop: spacing.sm,
  },
  retryText: {
    color: H.text,
    fontWeight: '800',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    zIndex: 40,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: H.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.xl,
    maxHeight: '82%',
    zIndex: 50,
    borderTopWidth: 1,
    borderColor: H.border,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: H.border,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: H.text },
  sheetScroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  sheetCodeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.border,
    backgroundColor: H.surface2,
  },
  sheetCodeLinkText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: H.text,
  },
  sheetLoader: { paddingVertical: spacing.lg, alignItems: 'center' },
  proUpsellInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: H.goldSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.35)',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  proUpsellText: { flex: 1, color: H.text2, fontSize: 12, fontWeight: '700', lineHeight: 17 },
  freeHintInline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: H.surface2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.border,
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  freeHintInlineText: {
    flex: 1,
    color: H.text2,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: H.text3,
    marginTop: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderColor: H.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    color: H.text,
    backgroundColor: H.surface2,
    marginTop: spacing.xs,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  submitButton: {
    marginTop: spacing.lg,
    backgroundColor: H.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: { opacity: 0.45 },
  submitText: {
    color: '#052e13',
    fontWeight: '900',
    fontSize: 15,
  },
  previewLoading: { fontSize: 12, color: H.text2, marginTop: spacing.sm },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: H.primaryDim,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: H.borderStrong,
    marginTop: spacing.sm,
  },
  previewName: { fontWeight: '800', color: H.text, fontSize: 15 },
  previewMeta: { fontSize: 12, color: H.text2, marginTop: 4 },
  resultsList: { gap: spacing.xs, marginTop: spacing.sm },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: H.border,
  },
  resultName: { fontSize: 15, fontWeight: '800', color: H.text },
  resultMeta: { fontSize: 12, color: H.text2, marginTop: 4 },
  resultBadgeMuted: {
    fontSize: 11,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: H.warningBackground,
    color: H.warningText,
    fontWeight: '800',
    overflow: 'hidden',
  },
  resultBadgeOk: {
    fontSize: 11,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: H.primaryDim,
    color: H.primary,
    fontWeight: '800',
    overflow: 'hidden',
  },
  noResults: { fontSize: 13, color: H.text2, textAlign: 'center', marginTop: spacing.md },
  joinSmall: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: H.primary,
    borderRadius: radius.lg,
  },
  joinSmallDisabled: { opacity: 0.5 },
  joinSmallText: { color: '#052e13', fontWeight: '900', fontSize: 12 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11, 15, 20, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  pressedSoft: { opacity: 0.88 },
});
