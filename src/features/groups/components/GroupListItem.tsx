/**
 * Item da lista "MEUS GRUPOS" no padrão premium.
 *
 * - Escudo circular (iniciais) à esquerda.
 * - Bloco principal com nome, badge `Ativo` quando selecionado, contexto
 *   "{membros} · {rodadas}".
 * - Chevron à direita; `onLongPress` opcional para sair do grupo.
 */
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { GroupInitialsShield } from './GroupInitialsShield';
import { AppText, StatusPill } from '../../../components/ui';
import { Pressable } from '../../../components/ui/RNPressable';
import { fmt, t } from '../../../i18n/pt-BR';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing } from '../../../theme';
import type { Group } from '../types';

function groupMembersLabel(g: Group): string {
  const n = g.membersCount ?? g.memberCount;
  if (typeof n !== 'number') return t.groups.membersUnknown;
  return `${n} ${n === 1 ? t.groups.membersSingular : t.groups.membersPlural}`;
}

export interface GroupListItemProps {
  group: Group;
  isActive: boolean;
  roundsCount?: number;
  season?: string | number;
  onPress: () => void;
  onLongPress?: () => void;
}

function GroupListItemInner({
  group,
  isActive,
  roundsCount,
  season,
  onPress,
  onLongPress,
}: GroupListItemProps) {
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;

  const handlePress = useCallback(() => {
    haptics.tap();
    onPressRef.current();
  }, []);

  const handleLongPress = useCallback(() => {
    onLongPressRef.current?.();
  }, []);

  const contextPieces: string[] = [];
  if (season) contextPieces.push(String(season));
  contextPieces.push(groupMembersLabel(group));
  if (typeof roundsCount === 'number') {
    const template = roundsCount === 1 ? t.groups.premium.roundsSingular : t.groups.premium.roundsPlural;
    contextPieces.push(fmt(template, { n: roundsCount }));
  }
  const contextLine = contextPieces.join(' · ');

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress ? handleLongPress : undefined}
      delayLongPress={500}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={group.name}
      accessibilityHint={t.groups.premium.cardHint}
      style={({ pressed }) => [
        styles.row,
        isActive && styles.rowActive,
        pressed && styles.pressed,
      ]}
    >
      <GroupInitialsShield name={group.name} isActive={isActive} size={52} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong" style={styles.title} numberOfLines={1}>
            {group.name}
          </AppText>
          {isActive ? <StatusPill status="success" label={t.groups.premium.activeBadge} /> : null}
        </View>
        {contextLine ? (
          <AppText variant="caption" color={appDs.textSecondary} numberOfLines={1}>
            {contextLine}
          </AppText>
        ) : null}
        {group.inviteCode ? (
          <AppText variant="mono" color={appDs.textMuted} numberOfLines={1}>
            {group.inviteCode}
          </AppText>
        ) : null}
      </View>
      <View style={styles.chevron}>
        <Ionicons name="chevron-forward" size={18} color={appDs.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: appDs.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: appDs.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...appDs.shadows.card,
  },
  rowActive: {
    borderColor: appDs.borderStrong,
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
  },
  pressed: { opacity: 0.9 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 16,
    flexShrink: 1,
  },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: appDs.border,
    backgroundColor: appDs.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const GroupListItem = memo(GroupListItemInner, (prev, next) => {
  return (
    prev.group === next.group &&
    prev.isActive === next.isActive &&
    prev.roundsCount === next.roundsCount &&
    prev.season === next.season
  );
});
