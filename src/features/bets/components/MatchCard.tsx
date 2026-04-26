/**
 * Cartão de partida da tela de Palpites premium.
 *
 * Encapsula horário + pílula de status, escudos de cada time e o
 * `ScorePad` central. O card muda de borda/fundo conforme o estado
 * do palpite (pending/incomplete/invalid/saved/locked). O consumo
 * fica puro: o componente não decide o status — apenas renderiza o
 * que vier em `status` e dispara `onChangeGuess` para cada lado.
 */
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useRef } from 'react';
import { StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { TeamBadge } from './TeamBadge';
import { AppText } from '../../../components/ui/AppText';
import { Pressable } from '../../../components/ui/RNPressable';
import { StatusPill } from '../../../components/ui/StatusPill';
import { fmt, t } from '../../../i18n/pt-BR';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing, typography } from '../../../theme';
import type { Match } from '../types';

export type MatchCardStatus =
  | 'pending'
  | 'saved'
  | 'incomplete'
  | 'locked'
  | 'invalid';

export interface MatchCardGuess {
  home: string;
  away: string;
}

export interface MatchCardProps {
  match: Match;
  guess: MatchCardGuess;
  status: MatchCardStatus;
  onChangeGuess: (side: 'home' | 'away', value: string) => void;
}

/** Rótulo legível: prioriza `name` completo; cobre API que troca/abrevia campos. */
function teamDisplayLabel(team: Match['home']): string {
  const name = (team.name ?? '').trim();
  const short = (team.shortName ?? '').trim();
  if (name.length >= 4) return name;
  if (short.length > name.length) return short;
  if (name.length >= 2) return name;
  if (short.length >= 2) return short;
  return name || short || '—';
}

function MatchCardInner({ match, guess, status, onChangeGuess }: MatchCardProps) {
  const onChangeRef = useRef(onChangeGuess);
  onChangeRef.current = onChangeGuess;
  const stableOnChange = useCallback((side: 'home' | 'away', value: string) => {
    onChangeRef.current(side, value);
  }, []);
  const locked = status === 'locked' || !match.market.isOpen;
  const kickoff = new Date(match.kickoffAt);
  const kickoffLabel = kickoff.toLocaleString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const containerTone: ViewStyle | undefined =
    status === 'pending'
      ? styles.cardPending
      : status === 'incomplete'
        ? styles.cardIncomplete
        : status === 'invalid'
          ? styles.cardInvalid
          : status === 'saved'
            ? styles.cardSaved
            : undefined;

  return (
    <View
      style={[
        styles.card,
        containerTone,
        locked && styles.cardLocked,
      ]}
    >
      <View style={styles.header}>
        <AppText variant="caption" color={appDs.textSecondary} style={styles.kickoff}>
          {kickoffLabel}
        </AppText>
        <StatusChip status={status} />
      </View>

      <View style={styles.matchRow}>
        <View style={styles.teamBlock}>
          <TeamBadge
            name={match.home.name}
            shortName={match.home.shortName}
            logoUrl={match.home.logoUrl}
            size={36}
          />
          <AppText
            variant="caption"
            color={appDs.text}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={styles.teamName}
          >
            {teamDisplayLabel(match.home)}
          </AppText>
        </View>

        <View style={styles.scoreboard}>
          <ScorePad
            value={guess.home}
            onChange={(v) => stableOnChange('home', v)}
            disabled={locked}
            inputA11y={t.bets.premium.scoreHomeA11y}
          />
          <AppText style={styles.scoreSep}>×</AppText>
          <ScorePad
            value={guess.away}
            onChange={(v) => stableOnChange('away', v)}
            disabled={locked}
            inputA11y={t.bets.premium.scoreAwayA11y}
          />
        </View>

        <View style={styles.teamBlock}>
          <TeamBadge
            name={match.away.name}
            shortName={match.away.shortName}
            logoUrl={match.away.logoUrl}
            size={36}
          />
          <AppText
            variant="caption"
            color={appDs.text}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={styles.teamName}
          >
            {teamDisplayLabel(match.away)}
          </AppText>
        </View>
      </View>

      {match.finalScore ? (
        <AppText variant="caption" color={appDs.textSecondary} style={styles.finalScore}>
          {fmt(t.bets.finalScoreLabelTemplate, {
            home: match.finalScore.home,
            away: match.finalScore.away,
          })}
        </AppText>
      ) : null}
    </View>
  );
}

function StatusChip({ status }: { status: MatchCardStatus }) {
  switch (status) {
    case 'pending':
      return <StatusPill status="pending" label={t.bets.premium.status.missing} icon="alert-circle-outline" />;
    case 'incomplete':
      return <StatusPill status="pending" label={t.bets.premium.status.incomplete} icon="ellipsis-horizontal-circle-outline" />;
    case 'invalid':
      return <StatusPill status="danger" label={t.bets.premium.status.invalid} />;
    case 'saved':
      return <StatusPill status="success" label={t.bets.premium.status.saved} />;
    case 'locked':
    default:
      return <StatusPill status="closed" label={t.bets.premium.status.locked} icon="lock-closed-outline" />;
  }
}

interface ScorePadProps {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  inputA11y: string;
}

function ScorePad({ value, onChange, disabled, inputA11y }: ScorePadProps) {
  const dec = () => {
    if (disabled) return;
    haptics.tap();
    if (value === '') return;
    const n = parseInt(value, 10);
    if (!Number.isInteger(n)) return;
    if (n <= 0) onChange('');
    else onChange(String(n - 1));
  };

  const inc = () => {
    if (disabled) return;
    haptics.tap();
    if (value === '') {
      onChange('0');
      return;
    }
    const n = parseInt(value, 10);
    if (Number.isInteger(n) && n < 99) onChange(String(n + 1));
  };

  const minusDisabled = disabled || value === '';

  return (
    <View style={[styles.scorePad, disabled && styles.scorePadDisabled]}>
      <Pressable
        onPress={dec}
        disabled={minusDisabled}
        style={({ pressed }) => [
          styles.scorePadBtn,
          minusDisabled && styles.scorePadBtnDisabled,
          pressed && !minusDisabled && styles.scorePadBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t.bets.premium.minusA11y}
      >
        <Ionicons
          name="remove"
          size={18}
          color={minusDisabled ? appDs.textMuted : appDs.text}
        />
      </Pressable>
      <TextInput
        accessibilityLabel={inputA11y}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, '').slice(0, 2))}
        editable={!disabled}
        keyboardType="number-pad"
        style={[styles.scoreInput, disabled && styles.scoreInputDisabled]}
        placeholder="—"
        placeholderTextColor={appDs.textMuted}
        maxLength={2}
      />
      <Pressable
        onPress={inc}
        disabled={disabled}
        style={({ pressed }) => [
          styles.scorePadBtn,
          disabled && styles.scorePadBtnDisabled,
          pressed && !disabled && styles.scorePadBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t.bets.premium.plusA11y}
      >
        <Ionicons name="add" size={18} color={disabled ? appDs.textMuted : appDs.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
    padding: spacing.md,
    gap: spacing.sm,
    ...appDs.shadows.card,
  },
  cardPending: {
    borderStyle: 'solid',
    borderColor: appDs.border,
    borderLeftWidth: 3,
    borderLeftColor: appDs.gold,
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
  },
  cardIncomplete: {
    borderColor: 'rgba(245, 158, 11, 0.55)',
  },
  cardInvalid: {
    borderColor: 'rgba(248, 113, 113, 0.55)',
  },
  cardSaved: {
    borderColor: appDs.borderStrong,
  },
  cardLocked: {
    opacity: 0.55,
    backgroundColor: appDs.surfaceElevated,
    borderColor: appDs.border,
    borderStyle: 'solid',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  kickoff: { flexShrink: 1 },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  /**
   * Coluna escudo + nome. Centralizada (horizontal e vertical) para que
   * times com nome longo (Internacional, Palmeiras, Bragantino…) quebrem
   * em duas linhas alinhadas simetricamente sob o escudo, em vez de
   * ficarem empurrados contra uma borda.
   */
  teamBlock: {
    flexBasis: 0,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'column',
    alignItems: 'center',
    gap: spacing.xs,
  },
  teamName: {
    ...typography.caption,
    color: appDs.text,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 16,
    textAlign: 'center',
    width: '100%',
  },
  scoreboard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
    flexGrow: 0,
    marginTop: 4,
  },
  scorePad: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: appDs.border,
    overflow: 'hidden',
  },
  scorePadDisabled: { opacity: 0.6 },
  scorePadBtn: {
    width: 32,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: appDs.surface,
  },
  scorePadBtnDisabled: { backgroundColor: 'transparent' },
  scorePadBtnPressed: { opacity: 0.78 },
  scoreInput: {
    width: 30,
    height: 42,
    textAlign: 'center',
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    color: appDs.text,
    backgroundColor: appDs.surfaceElevated,
    padding: 0,
  },
  scoreInputDisabled: { color: appDs.textMuted },
  scoreSep: {
    color: appDs.textMuted,
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    paddingHorizontal: 2,
  },
  finalScore: {
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});

export const MatchCard = memo(MatchCardInner, (prev, next) => {
  return (
    prev.match === next.match &&
    prev.guess.home === next.guess.home &&
    prev.guess.away === next.guess.away &&
    prev.status === next.status
  );
});
