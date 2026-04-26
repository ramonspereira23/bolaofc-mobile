import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../components/Screen';
import { colors, spacing, typography } from '../theme';

interface PlaceholderProps {
  title: string;
  description: string;
  badge?: string;
  children?: ReactNode;
}

export function PlaceholderScreen({ title, description, badge, children }: PlaceholderProps) {
  return (
    <Screen edges={{ top: false, bottom: true, left: true, right: true }}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.description}>{description}</Text>
      {children ? <View style={styles.children}>{children}</View> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  title: typography.title,
  description: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  badge: {
    backgroundColor: colors.warningBackground,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: 999,
  },
  badgeText: {
    color: colors.warningText,
    fontSize: 11,
    fontWeight: '600',
  },
  children: {
    marginTop: spacing.lg,
  },
});
