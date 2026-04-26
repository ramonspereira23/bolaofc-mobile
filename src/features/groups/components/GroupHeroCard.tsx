/**
 * Header premium da ficha do grupo.
 *
 * - Escudo 56x56 com iniciais (fallback enquanto não há asset dedicado).
 * - Nome (`typography.title`) + subtítulo "{season} · {membros} · {rodadas}".
 * - Descrição opcional (`body`) para dar contexto antes das abas.
 */
import { StyleSheet, View } from 'react-native';

import { GroupInitialsShield } from './GroupInitialsShield';
import { AppText, StatusPill } from '../../../components/ui';
import { fmt, t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing } from '../../../theme';
import type { Group } from '../types';

export interface GroupHeroCardProps {
  group: Group;
  isActive?: boolean;
  season?: string | number;
  membersCount?: number;
  roundsCount?: number;
}

export function GroupHeroCard({
  group,
  isActive = false,
  season,
  membersCount,
  roundsCount,
}: GroupHeroCardProps) {
  const pieces: string[] = [];
  if (season) pieces.push(String(season));

  const mc = membersCount ?? group.membersCount ?? group.memberCount;
  if (typeof mc === 'number') {
    pieces.push(`${mc} ${mc === 1 ? t.groups.membersSingular : t.groups.membersPlural}`);
  }
  if (typeof roundsCount === 'number') {
    const template = roundsCount === 1 ? t.groups.premium.roundsSingular : t.groups.premium.roundsPlural;
    pieces.push(fmt(template, { n: roundsCount }));
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <GroupInitialsShield name={group.name} size={56} isActive={isActive} />
        <View style={styles.body}>
          <AppText variant="title" numberOfLines={2}>
            {group.name}
          </AppText>
          {pieces.length > 0 ? (
            <AppText variant="caption" color={appDs.textSecondary} numberOfLines={1}>
              {pieces.join(' · ')}
            </AppText>
          ) : null}
        </View>
        {isActive ? (
          <StatusPill status="success" label={t.groups.premium.activeBadge} />
        ) : null}
      </View>
      {group.description ? (
        <AppText variant="body" color={appDs.textSecondary} style={styles.description}>
          {group.description}
        </AppText>
      ) : (
        <AppText variant="caption" color={appDs.textMuted} style={styles.description}>
          {t.groups.premium.overviewNoDescription}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: appDs.surface,
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    ...appDs.shadows.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  description: {
    marginTop: spacing.xs,
  },
});
