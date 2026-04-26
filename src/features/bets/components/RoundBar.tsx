/**
 * Barra de navegação de rodada (Palpites premium).
 *
 * Exibe um chip central verde "Rodada X/Y" e dois botões laterais
 * (chevron-back/forward) para navegar entre rodadas. Desabilita as
 * setas conforme `canGoPrev` / `canGoNext` e aplica estilo de
 * "disabled" sem perder a área de toque mínima (44pt).
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { Pressable } from '../../../components/ui/RNPressable';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing } from '../../../theme';

export interface RoundBarProps {
  roundNumber: number | undefined;
  totalRounds?: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Rótulo do chip. Se não informado, usa `Rodada X/Y` (ou `Rodada X`). */
  label?: string;
  prevA11yLabel?: string;
  nextA11yLabel?: string;
}

export function RoundBar({
  roundNumber,
  totalRounds,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  label,
  prevA11yLabel,
  nextA11yLabel,
}: RoundBarProps) {
  const chipLabel =
    label ??
    (roundNumber
      ? totalRounds
        ? `Rodada ${roundNumber}/${totalRounds}`
        : `Rodada ${roundNumber}`
      : 'Rodada —');

  const handlePrev = () => {
    if (!canGoPrev) return;
    haptics.tap();
    onPrev();
  };

  const handleNext = () => {
    if (!canGoNext) return;
    haptics.tap();
    onNext();
  };

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={handlePrev}
        disabled={!canGoPrev}
        style={({ pressed }) => [
          styles.nav,
          !canGoPrev && styles.navDisabled,
          pressed && canGoPrev && styles.navPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={prevA11yLabel ?? 'Rodada anterior'}
        accessibilityState={{ disabled: !canGoPrev }}
      >
        <Ionicons
          name="chevron-back"
          size={20}
          color={canGoPrev ? appDs.text : appDs.textMuted}
        />
      </Pressable>

      <View style={styles.chip}>
        <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
          {chipLabel}
        </AppText>
      </View>

      <Pressable
        onPress={handleNext}
        disabled={!canGoNext}
        style={({ pressed }) => [
          styles.nav,
          !canGoNext && styles.navDisabled,
          pressed && canGoNext && styles.navPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={nextA11yLabel ?? 'Próxima rodada'}
        accessibilityState={{ disabled: !canGoNext }}
      >
        <Ionicons
          name="chevron-forward"
          size={20}
          color={canGoNext ? appDs.text : appDs.textMuted}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
  },
  nav: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: appDs.surfaceElevated,
    borderWidth: 1,
    borderColor: appDs.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navDisabled: { opacity: 0.35 },
  navPressed: { opacity: 0.82 },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    backgroundColor: appDs.primary,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
