/**
 * Linha de 3 KPIs do perfil: GRUPOS · PALPITES · APROV.
 *
 * Valores em `typography.title`; labels em `typography.label`.
 * Se `loading === true`, renderiza placeholders "—" mantendo o layout.
 */
import { StyleSheet, View } from 'react-native';

import { AppCard } from '../../../components/ui/AppCard';
import { AppText } from '../../../components/ui/AppText';
import { t } from '../../../i18n/pt-BR';
import { formatPercentForDisplay } from '../../../lib/format/percentDisplay';
import { appDs, spacing } from '../../../theme';

export interface ProfileKpisProps {
  groups: number | null | undefined;
  bets: number | null | undefined;
  /** Aproveitamento: fração (0–1) ou percentual (0–100). `null` renderiza "—". */
  accuracy: number | null | undefined;
  loading?: boolean;
}

function formatInt(value: number | null | undefined, loading: boolean): string {
  if (loading || value == null || !Number.isFinite(value)) return '—';
  return Math.round(value).toString();
}

function formatPct(value: number | null | undefined, loading: boolean): string {
  if (loading) return '—';
  return formatPercentForDisplay(value);
}

export function ProfileKpis({ groups, bets, accuracy, loading = false }: ProfileKpisProps) {
  return (
    <AppCard>
      <View style={styles.row} accessibilityRole="summary">
        <Kpi value={formatInt(groups, loading)} label={t.profile.premium.kpis.groups} />
        <View style={styles.divider} />
        <Kpi value={formatInt(bets, loading)} label={t.profile.premium.kpis.bets} />
        <View style={styles.divider} />
        <Kpi value={formatPct(accuracy, loading)} label={t.profile.premium.kpis.accuracy} />
      </View>
    </AppCard>
  );
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.cell}>
      <AppText variant="title" color={appDs.text} style={styles.value} numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="label" color={appDs.textMuted} style={styles.label} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    minWidth: 0,
  },
  value: {
    textAlign: 'center',
  },
  label: {
    textAlign: 'center',
  },
  divider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: appDs.border,
    marginVertical: spacing.xs,
  },
});
