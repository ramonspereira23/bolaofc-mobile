/**
 * Menu clicável do perfil — lista em `AppCard` único com divisores sutis.
 *
 * Cada item tem: ícone à esquerda (`Ionicons`), label central, chevron direita.
 * Dispara `haptics.tap()` no `onPressIn`. Opcionalmente exibe um `badge`
 * pequeno à direita do label (ex.: "Em breve").
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppCard } from '../../../components/ui/AppCard';
import { Pressable } from '../../../components/ui/RNPressable';
import { AppText } from '../../../components/ui/AppText';
import { haptics } from '../../../lib/haptics';
import { appDs, radius, spacing } from '../../../theme';

export interface ProfileMenuItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** Chamada quando o item é tocado. */
  onPress: () => void;
  /** Rótulo curto opcional à direita do label (ex.: "Em breve"). */
  badge?: string;
  /** Cor do ícone (default: `appDs.text`). */
  iconColor?: string;
}

export interface ProfileMenuProps {
  items: ProfileMenuItem[];
}

export function ProfileMenu({ items }: ProfileMenuProps) {
  return (
    <AppCard noPadding>
      {items.map((item, index) => (
        <View key={item.id}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPressIn={() => haptics.tap()}
            onPress={item.onPress}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={item.icon}
                size={20}
                color={item.iconColor ?? appDs.text}
              />
            </View>
            <AppText variant="bodyStrong" color={appDs.text} style={styles.label} numberOfLines={1}>
              {item.label}
            </AppText>
            {item.badge ? (
              <View style={styles.badge}>
                <AppText variant="caption" color={appDs.textMuted} style={styles.badgeText}>
                  {item.badge}
                </AppText>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={appDs.textMuted} />
          </Pressable>
        </View>
      ))}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  pressed: {
    backgroundColor: appDs.surfaceElevated,
  },
  iconWrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: appDs.border,
  },
  badgeText: {
    fontSize: 10,
    letterSpacing: 0.5,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: appDs.border,
    marginHorizontal: spacing.lg,
  },
});
