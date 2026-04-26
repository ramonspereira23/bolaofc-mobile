/**
 * Grid 3 colunas (`POSIÇÃO / PONTOS / APROVEIT.`) para o bloco "Seu resumo"
 * da Home Premium. Mostra skeletons enquanto carrega.
 */
import { StyleSheet, View } from 'react-native';

import { Skeleton } from '../../../components/Skeleton';
import { AppText } from '../../../components/ui';
import { t } from '../../../i18n/pt-BR';
import { formatPercentForDisplay } from '../../../lib/format/percentDisplay';
import { appDs, radius, spacing, typography } from '../../../theme';

export interface SummaryStatsProps {
  position: number | null | undefined;
  points: number | null | undefined;
  /** Aproveitamento: fração (0–1) ou percentual (0–100), conforme o backend. */
  accuracy: number | null | undefined;
  loading?: boolean;
}

export function SummaryStats({ position, points, accuracy, loading = false }: SummaryStatsProps) {
  if (loading) {
    return (
      <View style={styles.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.cell}>
            <Skeleton height={10} width="60%" baseColor={appDs.surfaceElevated} />
            <Skeleton
              height={26}
              width="70%"
              baseColor={appDs.surfaceElevated}
              borderRadius={radius.sm}
              style={{ marginTop: spacing.xs }}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Cell label={t.home.premium.position} value={formatPosition(position)} />
      <Cell label={t.home.premium.points} value={formatNumber(points)} />
      <Cell label={t.home.premium.accuracy} value={formatPercentForDisplay(accuracy)} />
    </View>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <AppText variant="label" color={appDs.textMuted} numberOfLines={1}>
        {label}
      </AppText>
      <AppText
        style={[typography.title, styles.value]}
        color={appDs.text}
        numberOfLines={1}
      >
        {value}
      </AppText>
    </View>
  );
}

function formatPosition(v: number | null | undefined): string {
  return typeof v === 'number' && Number.isFinite(v) ? `${v}º` : '—';
}

function formatNumber(v: number | null | undefined): string {
  return typeof v === 'number' && Number.isFinite(v) ? String(v) : '—';
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cell: {
    flex: 1,
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: appDs.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'flex-start',
  },
  value: {
    marginTop: spacing.xs,
    fontSize: 24,
    lineHeight: 28,
  },
});
