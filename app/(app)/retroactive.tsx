import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ShellProfileAvatarTrailing } from '../../src/components/AppShellHeader';
import { Screen } from '../../src/components/Screen';
import { Pressable } from '../../src/components/ui/RNPressable';
import {
  usePendingRetroactiveForGroup,
  usePendingRetroactiveSummary,
  type PendingRetroactiveGuessItem,
  type PendingRetroactiveRound,
} from '../../src/features/retroactive';
import { fmt, t } from '../../src/i18n/pt-BR';
import { appShellColors as colors, radius, spacing, typography } from '../../src/theme';

type ViewMode = 'summary' | 'group';

export default function RetroactiveRoute() {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<ViewMode>('summary');
  const [selectedGroup, setSelectedGroup] = useState<{ id: string; name: string } | null>(null);

  return (
    <Screen background={colors.background} edges={{ top: false, bottom: true, left: true, right: true }}>
      <Stack.Screen
        options={{
          title: view === 'summary' ? 'Palpites retroativos' : selectedGroup?.name ?? 'Grupo',
          headerShown: true,
          headerBackTitle: 'Voltar',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: { color: colors.textPrimary, fontWeight: '700' },
          headerShadowVisible: false,
          headerRight: () => <ShellProfileAvatarTrailing avatarSize={32} />,
        }}
      />
      {view === 'summary' ? (
        <SummaryView
          bottomInset={insets.bottom}
          onSelectGroup={(g) => {
            setSelectedGroup(g);
            setView('group');
          }}
        />
      ) : selectedGroup ? (
        <GroupView
          groupId={selectedGroup.id}
          bottomInset={insets.bottom}
          onBack={() => {
            setSelectedGroup(null);
            setView('summary');
          }}
        />
      ) : null}
    </Screen>
  );
}

function SummaryView({
  onSelectGroup,
  bottomInset,
}: {
  onSelectGroup: (g: { id: string; name: string }) => void;
  bottomInset: number;
}) {
  const { data, loading, error, refetch } = usePendingRetroactiveSummary();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          onPress={refetch}
          style={styles.retryButton}
          accessibilityRole="button"
          accessibilityLabel={t.common.retry}
        >
          <Text style={styles.retryText}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  const groups = data?.groups ?? [];

  if (groups.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="checkmark-done-circle-outline" size={42} color={colors.textMuted} />
        <Text style={styles.emptyTitle}>Tudo em dia</Text>
        <Text style={styles.emptyText}>
          Você não tem palpites retroativos pendentes de aceite no momento.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={groups}
      keyExtractor={(g) => g.groupId}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.listContainer, { paddingBottom: Math.max(bottomInset + 96, spacing.xxl) }]}
      initialNumToRender={10}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          accessibilityLabel={t.retroactive.refreshA11y}
        />
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => onSelectGroup({ id: item.groupId, name: item.groupName })}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          accessibilityRole="button"
          accessibilityLabel={fmt(t.retroactive.groupRowA11y, {
            name: item.groupName,
            pending: item.pendingCount,
            rounds: item.pendingRoundsCount,
          })}
        >
          <View style={styles.cardIcon}>
            <Ionicons name="time-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>{item.groupName}</Text>
            <Text style={styles.cardMeta}>
              {item.pendingCount} {item.pendingCount === 1 ? 'palpite' : 'palpites'} em{' '}
              {item.pendingRoundsCount}{' '}
              {item.pendingRoundsCount === 1 ? 'rodada' : 'rodadas'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      )}
    />
  );
}

function GroupView({
  groupId,
  onBack,
  bottomInset,
}: {
  groupId: string;
  onBack: () => void;
  bottomInset: number;
}) {
  const { data, loading, error, refetch, respond, responding } = usePendingRetroactiveForGroup(groupId);
  const [refreshing, setRefreshing] = useState(false);
  const [activeRoundId, setActiveRoundId] = useState<string | null>(null);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const rounds = useMemo<PendingRetroactiveRound[]>(() => data?.rounds ?? [], [data?.rounds]);

  const handleRespond = useCallback(
    async (roundId: string, action: 'accept' | 'reject') => {
      setActiveRoundId(roundId);
      try {
        await respond({ roundId, action });
        Alert.alert(
          action === 'accept' ? 'Palpites aceitos' : 'Palpites rejeitados',
          action === 'accept'
            ? 'Os palpites da rodada foram aceitos.'
            : 'Os palpites foram rejeitados.',
        );
        if (data?.pendingCount === 1) {
          onBack();
        }
      } catch (err) {
        Alert.alert(
          'Não foi possível responder',
          err instanceof Error ? err.message : 'Tente novamente em instantes.',
        );
      } finally {
        setActiveRoundId(null);
      }
    },
    [data?.pendingCount, onBack, respond],
  );

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          onPress={refetch}
          style={styles.retryButton}
          accessibilityRole="button"
          accessibilityLabel={t.common.retry}
        >
          <Text style={styles.retryText}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  if (rounds.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="checkmark-circle-outline" size={42} color={colors.textMuted} />
        <Text style={styles.emptyTitle}>Sem pendências neste grupo</Text>
        <Text style={styles.emptyText}>Volte ao resumo para ver outros grupos com pendências.</Text>
        <Pressable
          onPress={onBack}
          style={styles.retryButton}
          accessibilityRole="button"
          accessibilityLabel={t.retroactive.backToSummaryA11y}
        >
          <Text style={styles.retryText}>Voltar ao resumo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={rounds}
      keyExtractor={(r) => r.roundId}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.listContainer, { paddingBottom: Math.max(bottomInset + 96, spacing.xxl) }]}
      initialNumToRender={8}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          accessibilityLabel={t.retroactive.refreshA11y}
        />
      }
      renderItem={({ item }) => (
        <View style={styles.roundCard}>
          <View style={styles.roundHeader}>
            <Text style={styles.roundTitle}>
              {item.roundName ?? `Rodada ${item.roundNumber}`}
            </Text>
            <Text style={styles.roundBadge}>
              {item.guesses.length} {item.guesses.length === 1 ? 'palpite' : 'palpites'}
            </Text>
          </View>
          <View style={styles.guessList}>
            {item.guesses.map((g) => (
              <GuessRow key={g.id} guess={g} />
            ))}
          </View>
          <View style={styles.actions}>
            <Pressable
              disabled={responding && activeRoundId === item.roundId}
              onPress={() => handleRespond(item.roundId, 'reject')}
              style={({ pressed }) => [
                styles.actionButton,
                styles.actionReject,
                pressed && styles.actionRejectPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t.retroactive.rejectRoundA11y}
            >
              {responding && activeRoundId === item.roundId ? (
                <ActivityIndicator color={colors.danger} />
              ) : (
                <Text style={styles.actionRejectText}>Rejeitar</Text>
              )}
            </Pressable>
            <Pressable
              disabled={responding && activeRoundId === item.roundId}
              onPress={() => handleRespond(item.roundId, 'accept')}
              style={({ pressed }) => [
                styles.actionButton,
                styles.actionAccept,
                pressed && styles.actionAcceptPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t.retroactive.acceptRoundA11y}
            >
              {responding && activeRoundId === item.roundId ? (
                <ActivityIndicator color={colors.textOnPrimary} />
              ) : (
                <Text style={styles.actionAcceptText}>Aceitar</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

function GuessRow({ guess }: { guess: PendingRetroactiveGuessItem }) {
  const proposed = guess.proposedAt
    ? new Date(guess.proposedAt).toLocaleDateString('pt-BR')
    : null;
  const homeLabel = guess.match.homeTeam.shortName ?? guess.match.homeTeam.name;
  const awayLabel = guess.match.awayTeam.shortName ?? guess.match.awayTeam.name;
  return (
    <View style={styles.guessRow}>
      <View style={styles.guessTeams}>
        <Text style={styles.guessTeamsText}>
          {homeLabel} <Text style={styles.guessSep}>×</Text> {awayLabel}
        </Text>
        <Text style={styles.guessMeta}>
          Proposto por {guess.proposedBy.name}
          {proposed ? ` · ${proposed}` : ''}
        </Text>
      </View>
      <View style={styles.guessScore}>
        <Text style={styles.guessScoreText}>
          {guess.homeScore}–{guess.awayScore}
        </Text>
        {guess.match.result ? (
          <Text style={styles.guessResult}>
            Final {guess.match.result.homeScore}–{guess.match.result.awayScore}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  errorText: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  retryButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
  },
  retryText: { color: colors.textPrimary, fontWeight: '600' },
  emptyTitle: { ...typography.heading, textAlign: 'center', color: colors.textPrimary },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  listContainer: {
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.background,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardPressed: { opacity: 0.85 },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: 2 },
  cardTitle: { ...typography.heading, fontSize: 15, color: colors.textPrimary },
  cardMeta: { ...typography.caption, color: colors.textSecondary },
  roundCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  roundHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  roundTitle: { ...typography.heading, fontSize: 15, color: colors.textPrimary },
  roundBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    color: colors.textSecondary,
  },
  guessList: { gap: spacing.xs, marginTop: spacing.xs },
  guessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  guessTeams: { flex: 1 },
  guessTeamsText: { fontSize: 13, color: colors.textPrimary, fontWeight: '600' },
  guessSep: { color: colors.textSecondary },
  guessMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  guessScore: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  guessScoreText: { fontWeight: '700', color: colors.textPrimary, fontSize: 13 },
  guessResult: { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionReject: {
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  actionRejectPressed: { backgroundColor: colors.dangerBackground },
  actionRejectText: { color: colors.danger, fontWeight: '700' },
  actionAccept: { backgroundColor: colors.primary },
  actionAcceptPressed: { backgroundColor: colors.primaryPressed },
  actionAcceptText: { color: colors.textOnPrimary, fontWeight: '700' },
});
