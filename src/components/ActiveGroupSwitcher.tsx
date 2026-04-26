import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useActiveGroup, useMyGroups } from '../features/groups';
import { premiumHome } from '../features/home/premiumHomeTokens';
import { fmt, t } from '../i18n/pt-BR';
import { colors, radius, spacing, typography } from '../theme';

import { Pressable } from './ui/RNPressable';

export function ActiveGroupSwitcher({
  label = 'Grupo',
  tone = 'light',
  compact = false,
}: {
  label?: string;
  /** `dark` alinha com a Home premium; `light` mantém o visual legado. */
  tone?: 'light' | 'dark';
  /** Versão compacta para headers mais baixos (especialmente Android). */
  compact?: boolean;
}) {
  const { activeGroupId, setActiveGroup, loading: loadingActive } = useActiveGroup();
  const { data: groups, loading: loadingGroups } = useMyGroups();
  const [open, setOpen] = useState(false);
  const [changingId, setChangingId] = useState<string | null>(null);

  const activeGroup = useMemo(
    () => groups?.find((g) => g.id === activeGroupId) ?? null,
    [groups, activeGroupId],
  );

  const isLoading = loadingActive || loadingGroups;
  const groupsList = groups ?? [];
  const d = tone === 'dark';

  const chooseGroup = async (groupId: string) => {
    if (groupId === activeGroupId) {
      setOpen(false);
      return;
    }
    setChangingId(groupId);
    try {
      await setActiveGroup(groupId);
      setOpen(false);
    } finally {
      setChangingId(null);
    }
  };

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.switcherButton,
          d && styles.switcherButtonDark,
          compact && styles.switcherButtonCompact,
          pressed && styles.switcherPressed,
        ]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t.home.premium.changeGroupA11y}
      >
        <Ionicons name="people-outline" size={14} color={d ? premiumHome.primary : colors.primary} />
        <View style={styles.switcherBody}>
          {!compact ? (
            <Text style={[styles.switcherLabel, d && styles.switcherLabelDark]}>{label}</Text>
          ) : null}
          <Text
            style={[styles.switcherValue, d && styles.switcherValueDark, compact && styles.switcherValueCompact]}
            numberOfLines={1}
          >
            {isLoading ? t.common.loading : activeGroup?.name ?? t.groups.premium.switcherPlaceholder}
          </Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={d ? premiumHome.text2 : colors.textSecondary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
        >
          <Pressable
            style={[styles.sheet, d && styles.sheetDark]}
            onPress={() => undefined}
            accessible={false}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, d && styles.sheetTitleDark]}>
                {t.groups.premium.switchSheetTitle}
              </Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t.common.close}
              >
                <Ionicons name="close" size={20} color={d ? premiumHome.text2 : colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetList}>
              {groupsList.length === 0 ? (
                <Text style={[styles.emptyText, d && styles.emptyTextDark]}>
                  {t.groups.emptyTitle}
                </Text>
              ) : (
                groupsList.map((group) => {
                  const selected = group.id === activeGroupId;
                  const loading = changingId === group.id;
                  const membersMeta =
                    typeof group.membersCount === 'number'
                      ? `${group.membersCount} ${
                          group.membersCount === 1 ? t.groups.membersSingular : t.groups.membersPlural
                        }`
                      : t.groups.membersUnknown;
                  return (
                    <Pressable
                      key={group.id}
                      style={({ pressed }) => [
                        styles.groupOption,
                        d && styles.groupOptionDark,
                        selected && (d ? styles.groupOptionSelectedDark : styles.groupOptionSelected),
                        pressed && styles.groupOptionPressed,
                      ]}
                      onPress={() => chooseGroup(group.id)}
                      accessibilityRole="button"
                      accessibilityLabel={fmt(t.groups.premium.activeGroupRowA11y, {
                        name: group.name,
                        members: membersMeta,
                      })}
                      accessibilityState={{ selected }}
                    >
                      <View style={styles.groupOptionBody}>
                        <Text
                          style={[styles.groupOptionName, d && styles.groupOptionNameDark]}
                          numberOfLines={1}
                        >
                          {group.name}
                        </Text>
                        <Text style={[styles.groupOptionMeta, d && styles.groupOptionMetaDark]}>
                          {membersMeta}
                        </Text>
                      </View>
                      {loading ? (
                        <ActivityIndicator color={d ? premiumHome.primary : colors.primary} />
                      ) : selected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={d ? premiumHome.primary : colors.primary}
                        />
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  switcherButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#dcfce7',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  switcherButtonDark: {
    borderColor: premiumHome.borderStrong,
    backgroundColor: premiumHome.surface2,
  },
  switcherButtonCompact: {
    paddingVertical: 4,
    paddingHorizontal: spacing.xs,
  },
  switcherPressed: { opacity: 0.85 },
  switcherBody: { flex: 1, minWidth: 0 },
  switcherLabel: {
    fontSize: 10,
    textTransform: 'uppercase',
    color: colors.textMuted,
    fontWeight: '700',
  },
  switcherValue: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  switcherLabelDark: { color: premiumHome.text3 },
  switcherValueDark: { color: premiumHome.text },
  switcherValueCompact: {
    fontSize: 12,
    lineHeight: 14,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.28)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    maxHeight: '70%',
  },
  sheetDark: {
    backgroundColor: premiumHome.surface,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: premiumHome.border,
  },
  sheetTitleDark: { color: premiumHome.text },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sheetTitle: { ...typography.heading, fontSize: 17 },
  sheetScroll: { maxHeight: 420 },
  sheetList: { gap: spacing.xs, paddingBottom: spacing.md },
  emptyText: { ...typography.caption, color: colors.textSecondary },
  emptyTextDark: { color: premiumHome.text2 },
  groupOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  groupOptionSelected: {
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
  },
  groupOptionDark: {
    borderColor: premiumHome.border,
    backgroundColor: premiumHome.surface2,
  },
  groupOptionSelectedDark: {
    borderColor: premiumHome.primary,
    backgroundColor: premiumHome.primaryDim,
  },
  groupOptionPressed: { opacity: 0.85 },
  groupOptionBody: { flex: 1, minWidth: 0 },
  groupOptionName: { ...typography.body, fontWeight: '700' },
  groupOptionNameDark: { color: premiumHome.text },
  groupOptionMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  groupOptionMetaDark: { color: premiumHome.text2 },
});
