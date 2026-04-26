import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useAuth } from '../auth';
import { AppText, UserAvatar } from './ui';
import { Pressable } from './ui/RNPressable';
import { t } from '../i18n/pt-BR';
import { haptics } from '../lib/haptics';
import { appDs, radius, spacing } from '../theme';

export type AppShellHeaderAppearance = 'default' | 'onPrimary';

export interface ShellProfileAvatarTrailingProps {
  /** Contagem opcional (ex.: retroativos pendentes). */
  badgeCount?: number;
  badgeAccessibilityLabel?: string;
  avatarSize?: number;
  appearance?: AppShellHeaderAppearance;
  showAvatar?: boolean;
  onAvatarPress?: () => void;
  /** Estilo no cluster da direita (badge + avatar). */
  style?: StyleProp<ViewStyle>;
}

/**
 * Avatar do usuário + badge opcional, para canto direito de cabeçalhos
 * (telas com layout próprio ou `headerRight` do Stack).
 */
export function ShellProfileAvatarTrailing({
  badgeCount = 0,
  badgeAccessibilityLabel,
  avatarSize = 44,
  appearance = 'default',
  showAvatar = true,
  onAvatarPress,
  style,
}: ShellProfileAvatarTrailingProps) {
  const router = useRouter();
  const { user } = useAuth();
  const showBadge = typeof badgeCount === 'number' && badgeCount > 0;

  const goProfile = () => {
    haptics.tap();
    if (onAvatarPress) {
      onAvatarPress();
      return;
    }
    router.push('/(app)/profile');
  };

  if (!showAvatar && !showBadge) return null;

  return (
    <View style={[styles.trailingCluster, style]}>
      {showBadge ? (
        <View
          style={[styles.badge, appearance === 'onPrimary' && styles.badgeOnPrimary]}
          accessibilityLabel={badgeAccessibilityLabel}
        >
          <AppText variant="label" color={appDs.background}>
            {badgeCount > 9 ? '9+' : String(badgeCount)}
          </AppText>
        </View>
      ) : null}
      {showAvatar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.appShell.openProfileA11y}
          hitSlop={8}
          onPress={goProfile}
          style={({ pressed }) => [
            appearance === 'onPrimary' && {
              borderWidth: 2,
              borderColor: 'rgba(255,255,255,0.38)',
              borderRadius: (avatarSize + 6) / 2,
              padding: 2,
            },
            pressed && { opacity: 0.88 },
          ]}
        >
          <UserAvatar
            name={user?.name?.trim() || 'Usuário'}
            imageUrl={user?.image ?? null}
            size={avatarSize}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

export interface AppShellHeaderProps {
  left: ReactNode;
  /** Ações extras à esquerda do badge/avatar (ex.: busca, CTAs). */
  trailing?: ReactNode;
  badgeCount?: number;
  badgeAccessibilityLabel?: string;
  appearance?: AppShellHeaderAppearance;
  avatarSize?: number;
  showAvatar?: boolean;
  onAvatarPress?: () => void;
  paddingTop?: number;
  paddingHorizontal?: number;
  marginBottom?: number;
  style?: StyleProp<ViewStyle>;
  /** Alinhamento vertical da linha com o bloco da esquerda. */
  alignItems?: 'flex-end' | 'center' | 'flex-start';
}

/**
 * Cabeçalho consistente: bloco livre à esquerda + (trailing opcional) + badge + avatar.
 */
export function AppShellHeader({
  left,
  trailing,
  badgeCount,
  badgeAccessibilityLabel,
  appearance = 'default',
  avatarSize,
  showAvatar,
  onAvatarPress,
  paddingTop = spacing.md,
  paddingHorizontal = spacing.lg,
  marginBottom = spacing.md,
  style,
  alignItems = 'flex-end',
}: AppShellHeaderProps) {
  return (
    <View
      style={[
        styles.row,
        {
          paddingTop,
          paddingHorizontal,
          marginBottom,
          alignItems,
        },
        style,
      ]}
    >
      <View style={styles.left}>{left}</View>
      <View style={styles.rightCluster}>
        {trailing}
        <ShellProfileAvatarTrailing
          badgeCount={badgeCount}
          badgeAccessibilityLabel={badgeAccessibilityLabel}
          appearance={appearance}
          avatarSize={avatarSize}
          showAvatar={showAvatar}
          onAvatarPress={onAvatarPress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  left: {
    flex: 1,
    minWidth: 0,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: spacing.sm,
  },
  trailingCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: appDs.orange,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  badgeOnPrimary: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
});
