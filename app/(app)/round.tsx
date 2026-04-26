import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActiveGroupSwitcher } from '../../src/components/ActiveGroupSwitcher';
import { ShellProfileAvatarTrailing } from '../../src/components/AppShellHeader';
import { Screen } from '../../src/components/Screen';
import { Skeleton } from '../../src/components/Skeleton';
import { AppButton, AppCard, AppText, UserAvatar } from '../../src/components/ui';
import { useAuth } from '../../src/auth';
import { useRoundMatrix } from '../../src/features/bets';
import { RoundBar, TeamBadge } from '../../src/features/bets/components';
import { useActiveGroup, useMyGroups } from '../../src/features/groups';
import { t } from '../../src/i18n/pt-BR';
import { haptics } from '../../src/lib/haptics';
import { scoreForCell } from '../../src/lib/scoring';
import { appDs, radius, spacing, typography } from '../../src/theme';

function renderCellLabel(home: number | null, away: number | null): string {
  return home == null || away == null ? '—' : `${home}×${away}`;
}

/** Retorna as cores de fundo e texto de uma célula conforme pontuação. */
function getCellColors(points: 0 | 1 | 2 | 4 | null): { bg: string; text: string } | null {
  if (points === null) return null;
  if (points === 4) return { bg: '#0d3b22', text: '#4ade80' };  // verde — placar exato
  if (points >= 1)  return { bg: '#3b2700', text: '#fcd34d' };  // âmbar — acertou resultado
  return               { bg: '#3b0f0f', text: '#fca5a5' };      // vermelho — errou
}

function teamCode(name: string, shortName?: string): string {
  const base = (shortName ?? name).trim();
  if (!base) return '---';
  return base.slice(0, 3).toUpperCase();
}

function shouldShowLock(params: {
  marketOpen: boolean;
  isMe: boolean;
  hasGuess: boolean;
  forceConceal: boolean;
}): boolean {
  if (params.isMe) return false;
  if (params.forceConceal) return true;
  return params.marketOpen && params.hasGuess;
}

function keyVariants(value: string | undefined): string[] {
  if (!value) return [];
  const raw = value.trim();
  if (!raw) return [];
  const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  return compact ? [raw, compact] : [raw];
}

export default function RoundMatrixRoute() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ groupId?: string; round?: string }>();
  const initialRound = params.round ? Number(params.round) : undefined;

  const { activeGroupId } = useActiveGroup();
  const { data: groups } = useMyGroups();
  const effectiveGroupId = (params.groupId as string | undefined) ?? activeGroupId ?? null;
  const activeGroup = groups?.find((g) => g.id === effectiveGroupId) ?? null;

  const {
    data,
    loading,
    error,
    refetch,
    roundNumber,
    setRoundNumber,
  } = useRoundMatrix(effectiveGroupId, Number.isFinite(initialRound) ? initialRound : undefined);

  // O `loading` global fica `true` em qualquer refetch (inclusive em background),
  // portanto não serve para controlar o `RefreshControl`. Mantemos um estado
  // isolado para o pull-to-refresh — do contrário o spinner ficava preso no
  // meio da tela no primeiro mount, sobreposto ao skeleton.
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    haptics.tap();
    setIsRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch]);

  const participantOrder = useMemo(() => data?.participants ?? [], [data?.participants]);
  const matchRows = useMemo(() => data?.matches ?? [], [data?.matches]);

  /**
   * Total de pontos por participante na rodada atual (mesma regra da web:
   * 4/2/1/0 por partida concluída). Partidas sem resultado não contam.
   * Recalculado apenas quando participantes/matches mudarem.
   */
  const totalPointsByParticipant = useMemo<Record<string, number>>(() => {
    const totals: Record<string, number> = {};
    for (const p of participantOrder) {
      let sum = 0;
      for (const m of matchRows) {
        const keys = [...keyVariants(p.id), ...keyVariants(p.name)];
        const cell =
          keys.map((k) => m.guessesByParticipantId[k]).find((v) => v !== undefined) ??
          m.guessesByParticipantId[p.id];
        const pts = scoreForCell(
          cell ? { homeScore: cell.homeScore, awayScore: cell.awayScore } : null,
          m.result ?? null,
        );
        if (pts !== null) sum += pts;
      }
      totals[p.id] = sum;
    }
    return totals;
  }, [participantOrder, matchRows]);
  const showSubtitle = Boolean(
    data?.competitionName &&
      data.competitionName.trim().toLowerCase() !==
        (activeGroup?.name ?? data?.groupName ?? '').trim().toLowerCase(),
  );

  return (
    <Screen edges={{ top: false, bottom: false, left: true, right: true }} noPadding background={appDs.background}>
      <View style={[styles.hero, { paddingTop: insets.top + spacing.xs }]}>
        <View style={styles.heroRow}>
          <View style={styles.heroLeft}>
            <AppText variant="label" color={appDs.textOnPrimary} style={styles.heroEyebrow}>
              Rodada
            </AppText>
            <AppText variant="heading" color={appDs.textOnPrimary} numberOfLines={1}>
              {activeGroup?.name ?? data?.groupName ?? 'Grupo ativo'}
            </AppText>
          </View>
          <View style={[styles.heroSwitcher, Platform.OS === 'android' && styles.heroSwitcherAndroid]}>
            <ActiveGroupSwitcher label="Grupo" tone="dark" compact={Platform.OS === 'android'} />
          </View>
          <ShellProfileAvatarTrailing appearance="onPrimary" avatarSize={40} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={appDs.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <RoundBar
          roundNumber={roundNumber}
          canGoPrev={Boolean(roundNumber && roundNumber > 1 && !loading)}
          canGoNext={Boolean(roundNumber && !loading)}
          onPrev={() => roundNumber && setRoundNumber(Math.max(1, roundNumber - 1))}
          onNext={() => roundNumber && setRoundNumber(roundNumber + 1)}
          prevA11yLabel={t.bets.previousRoundA11y}
          nextA11yLabel={t.bets.nextRoundA11y}
        />

        {showSubtitle ? (
          <AppText variant="caption" color={appDs.textSecondary} style={styles.subtitle}>
            {data?.competitionName}
          </AppText>
        ) : null}

        {loading && !data ? (
          <View style={styles.skeletonStack}>
            <Skeleton height={140} borderRadius={radius.xl} baseColor={appDs.surfaceElevated} />
            <Skeleton height={240} borderRadius={radius.xl} baseColor={appDs.surfaceElevated} />
          </View>
        ) : null}

        {error ? (
          <AppCard style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={28} color={appDs.danger} />
            <AppText variant="body" color={appDs.danger} style={styles.errorText}>
              {error}
            </AppText>
            <AppButton label={t.common.retry} variant="secondary" onPress={refetch} />
          </AppCard>
        ) : null}

        {!loading && !error && data ? (
          <View style={styles.matrixWrap}>
            <View style={styles.fixedMatchColumn}>
              <View style={[styles.matchCol, styles.headerCell, styles.matrixHeaderCell]}>
                <AppText variant="label" color={appDs.textMuted}>
                  {t.bets.premium.roundMatrixMatchCol}
                </AppText>
              </View>
              {matchRows.map((m) => (
                <View key={`match-fixed-${m.id}`} style={styles.matchCol}>
                  <View style={styles.teamsRow}>
                    <TeamBadge name={m.home.name} shortName={m.home.shortName} logoUrl={m.home.logoUrl} size={24} />
                    <AppText variant="caption" color={appDs.textSecondary} style={styles.teamCodeHome}>
                      {teamCode(m.home.name, m.home.shortName)}
                    </AppText>
                    <AppText variant="caption" color={appDs.textMuted} style={styles.teamCodeSep}>
                      ×
                    </AppText>
                    <AppText variant="caption" color={appDs.textSecondary} style={styles.teamCodeAway}>
                      {teamCode(m.away.name, m.away.shortName)}
                    </AppText>
                    <TeamBadge name={m.away.name} shortName={m.away.shortName} logoUrl={m.away.logoUrl} size={24} />
                  </View>
                </View>
              ))}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false}>
              <View>
                <View style={styles.headerRowRight}>
                  {participantOrder.map((p) => (
                    <View key={p.id} style={[styles.guessCol, styles.headerCell, styles.participantHeaderCol]}>
                      <UserAvatar
                        name={p.name}
                        imageUrl={p.avatarUrl}
                        size={28}
                        highlight={Boolean(p.isMe || (user?.id && p.id === user.id))}
                      />
                      <AppText
                        variant="label"
                        color={appDs.textMuted}
                        numberOfLines={1}
                        style={styles.participantName}
                      >
                        {p.name}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={appDs.primary}
                        style={styles.participantPoints}
                      >
                        {totalPointsByParticipant[p.id] ?? 0} pts
                      </AppText>
                    </View>
                  ))}
                </View>

                {matchRows.map((m) => (
                  <View key={`match-scroll-${m.id}`} style={styles.dataRowRight}>
                    {participantOrder.map((p) => {
                      const keys = [
                        ...keyVariants(p.id),
                        ...keyVariants(p.name),
                      ];
                      const cell =
                        keys
                          .map((k) => m.guessesByParticipantId[k])
                          .find((v) => v !== undefined) ??
                        m.guessesByParticipantId[p.id];
                      const hasGuess =
                        Boolean(cell?.hasGuess) ||
                        (cell?.homeScore != null && cell?.awayScore != null);
                      const marketOpen = Boolean(m.marketOpen);
                      const isMe = Boolean(p.isMe || (user?.id && p.id === user.id));
                      const forceConceal = Boolean(data.othersGuessesConcealed && !isMe);
                      const lock = shouldShowLock({ marketOpen, isMe, hasGuess, forceConceal });

                      const points = scoreForCell(
                        cell ? { homeScore: cell.homeScore, awayScore: cell.awayScore } : null,
                        m.result ?? null,
                      );
                      const cellColors = lock ? null : getCellColors(points);

                      return (
                        <View
                          key={`${m.id}-${p.id}`}
                          style={[
                            styles.guessCol,
                            cellColors ? { backgroundColor: cellColors.bg } : undefined,
                          ]}
                        >
                          {lock ? (
                            <Ionicons name="lock-closed" size={16} color={appDs.textSecondary} />
                          ) : (
                            <AppText
                              variant="bodyStrong"
                              color={cellColors ? cellColors.text : (cell?.locked ? appDs.textSecondary : appDs.text)}
                              style={styles.cellText}
                            >
                              {renderCellLabel(cell?.homeScore ?? null, cell?.awayScore ?? null)}
                            </AppText>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}

        <AppButton label={t.bets.premium.roundMatrixBack} variant="ghost" onPress={() => router.navigate('/(app)/bets')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  subtitle: {
    marginTop: -spacing.xs,
  },
  skeletonStack: { gap: spacing.md },
  errorCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorText: {
    textAlign: 'center',
  },
  matrixWrap: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
    backgroundColor: appDs.surface,
    overflow: 'hidden',
  },
  headerRowRight: {
    flexDirection: 'row',
  },
  dataRowRight: {
    flexDirection: 'row',
  },
  headerCell: {
    backgroundColor: appDs.surfaceElevated,
  },
  fixedMatchColumn: {
    borderRightWidth: 1,
    borderRightColor: appDs.border,
  },
  matchCol: {
    width: 152,
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: appDs.border,
  },
  guessCol: {
    width: 84,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: appDs.border,
    borderBottomWidth: 1,
    borderBottomColor: appDs.border,
    paddingHorizontal: spacing.xs,
  },
  /** Cabeçalho da matriz: avatar + nome + pontos (altura alinhada com coluna Partida). */
  matrixHeaderCell: {
    minHeight: 92,
    justifyContent: 'center',
  },
  participantHeaderCol: {
    minHeight: 92,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    gap: 4,
    justifyContent: 'center',
  },
  participantName: {
    textAlign: 'center',
  },
  /** Total acumulado da rodada, logo abaixo do nome no cabeçalho (paridade web). */
  participantPoints: {
    textAlign: 'center',
    fontFamily: 'Poppins_700Bold',
    marginTop: 2,
  },
  /**
   * Layout "escudo — SIGLA × SIGLA — escudo" com larguras fixas para as
   * siglas. Sem isso, códigos com larguras tipográficas diferentes (ex.:
   * VIT vs. INT vs. CFC) deslocavam os escudos horizontalmente e a coluna
   * ficava desalinhada linha a linha.
   */
  teamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  teamCodeHome: {
    width: 30,
    textAlign: 'right',
    fontFamily: 'Poppins_600SemiBold',
  },
  teamCodeAway: {
    width: 30,
    textAlign: 'left',
    fontFamily: 'Poppins_600SemiBold',
  },
  teamCodeSep: {
    width: 8,
    textAlign: 'center',
  },
  cellText: {
    textAlign: 'center',
  },
});
