/**
 * Switcher horizontal de abas (pill).
 *
 * Uso: navegação secundária dentro de telas (ex.: filtros,
 * sub-abas de palpites/ranking). Para as tabs principais do
 * app (tabs nativas do Expo Router) continuamos usando `<Tabs />`.
 */
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { Pressable } from './RNPressable';
import { haptics } from '../../lib/haptics';
import { appDs, radius, spacing } from '../../theme';

export interface TabSwitcherItem {
  id: string;
  label: string;
  badge?: number;
}

export interface TabSwitcherProps {
  items: TabSwitcherItem[];
  value: string;
  onChange: (id: string) => void;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export function TabSwitcher({ items, value, onChange, fullWidth = false, style }: TabSwitcherProps) {
  const content = (
    <View style={[styles.track, fullWidth && styles.trackFull]}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <Pressable
            key={item.id}
            onPress={() => {
              if (!active) haptics.tap();
              onChange(item.id);
            }}
            style={({ pressed }) => [
              styles.pill,
              fullWidth && styles.pillFull,
              active && styles.pillActive,
              pressed && !active && styles.pillPressed,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
          >
            <AppText
              variant="bodyStrong"
              color={active ? appDs.textOnPrimary : appDs.textSecondary}
            >
              {item.label}
            </AppText>
            {typeof item.badge === 'number' && item.badge > 0 ? (
              <View style={[styles.badge, active && styles.badgeActive]}>
                <AppText variant="label" color={active ? appDs.textOnPrimary : appDs.text}>
                  {item.badge > 99 ? '99+' : String(item.badge)}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  if (fullWidth) {
    return <View style={[styles.wrap, style]}>{content}</View>;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      style={style}
    >
      {content}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  scrollContent: {
    paddingHorizontal: spacing.xs,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xs,
    minHeight: 44,
    padding: 2,
    borderRadius: radius.pill,
    backgroundColor: appDs.surface,
    borderWidth: 1,
    borderColor: appDs.border,
    overflow: 'hidden',
  },
  trackFull: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    paddingVertical: 0,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  pillFull: { flex: 1 },
  pillActive: { backgroundColor: appDs.primary },
  pillPressed: { backgroundColor: appDs.surfaceElevated },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: appDs.surfaceElevated,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeActive: { backgroundColor: 'rgba(5, 46, 19, 0.25)' },
});
