/**
 * Botão padrão do DS premium.
 *
 * Variantes:
 * - `primary`: fundo verde (primary), texto escuro. CTA principal.
 * - `secondary`: outline verde com fundo `primaryDim`. CTA secundário.
 * - `ghost`: sem borda, apenas texto verde. Ações terciárias / inline.
 * - `danger`: fundo vermelho para ações destrutivas.
 *
 * Feedback:
 * - `haptics.tap()` no `onPressIn`.
 * - Se `onPress` retorna Promise, exibe spinner automaticamente até resolver;
 *   quando `hapticOnSuccess`, dispara `haptics.success()` no resolve.
 *   Em reject, dispara `haptics.error()` (silencioso; quem precisa tratar
 *   erro continua tratando externamente via toast etc.).
 */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { Pressable } from './RNPressable';
import { haptics } from '../../lib/haptics';
import { appDs, radius, spacing } from '../../theme';

export type AppButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warning';
export type AppButtonSize = 'md' | 'lg';

export interface AppButtonProps {
  label: string;
  /**
   * Handler do botão. Pode ser síncrono ou retornar uma `Promise`. Se for
   * Promise, o botão auto-gerencia estado de `loading` até resolver.
   */
  onPress?: () => void | Promise<unknown>;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  /** Força loading externo. Auto-loading de Promise roda em paralelo. */
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Dispara `haptics.success()` quando a Promise do `onPress` resolve. */
  hapticOnSuccess?: boolean;
  style?: ViewStyle;
}

interface VariantStyle {
  container: ViewStyle;
  text: string;
  iconColor: string;
  pressed: ViewStyle;
}

function getVariantStyle(variant: AppButtonVariant): VariantStyle {
  switch (variant) {
    case 'secondary':
      return {
        container: {
          backgroundColor: appDs.primaryDim,
          borderColor: appDs.borderStrong,
          borderWidth: 1,
        },
        text: appDs.primary,
        iconColor: appDs.primary,
        pressed: { opacity: 0.85 },
      };
    case 'ghost':
      return {
        container: {
          backgroundColor: 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
        },
        text: appDs.primary,
        iconColor: appDs.primary,
        pressed: { opacity: 0.6 },
      };
    case 'danger':
      return {
        container: {
          backgroundColor: appDs.danger,
          borderColor: appDs.danger,
          borderWidth: 1,
        },
        text: appDs.text,
        iconColor: appDs.text,
        pressed: { opacity: 0.85 },
      };
    case 'warning':
      return {
        container: {
          backgroundColor: appDs.warningBackground,
          borderColor: 'rgba(251, 191, 36, 0.45)',
          borderWidth: 1,
        },
        text: appDs.warningText,
        iconColor: appDs.warningText,
        pressed: { opacity: 0.85 },
      };
    case 'primary':
    default:
      return {
        container: {
          backgroundColor: appDs.primary,
          borderColor: appDs.primary,
          borderWidth: 1,
        },
        text: appDs.textOnPrimary,
        iconColor: appDs.textOnPrimary,
        pressed: { opacity: 0.88 },
      };
  }
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  hapticOnSuccess = false,
  style,
}: AppButtonProps) {
  const v = getVariantStyle(variant);
  const sizeStyle: ViewStyle =
    size === 'lg'
      ? { paddingVertical: spacing.md, paddingHorizontal: spacing.xl, minHeight: 52 }
      : { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, minHeight: 44 };
  const [autoLoading, setAutoLoading] = useState(false);
  const isBusy = loading || autoLoading;
  const isDisabled = disabled || isBusy;

  const handlePress = useCallback(async () => {
    if (!onPress) return;
    const result = onPress();
    if (!result || typeof (result as Promise<unknown>).then !== 'function') {
      return;
    }
    setAutoLoading(true);
    try {
      await result;
      if (hapticOnSuccess) haptics.success();
    } catch {
      haptics.error();
    } finally {
      setAutoLoading(false);
    }
  }, [onPress, hapticOnSuccess]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: isBusy }}
      disabled={isDisabled}
      onPressIn={() => {
        if (!isDisabled) haptics.tap();
      }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        sizeStyle,
        v.container,
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && v.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {isBusy ? (
        <ActivityIndicator color={v.iconColor} />
      ) : (
        <View style={styles.inner}>
          {icon && iconPosition === 'left' ? (
            <Ionicons name={icon} size={size === 'lg' ? 20 : 18} color={v.iconColor} />
          ) : null}
          <AppText variant={size === 'lg' ? 'bodyStrong' : 'bodyStrong'} color={v.text}>
            {label}
          </AppText>
          {icon && iconPosition === 'right' ? (
            <Ionicons name={icon} size={size === 'lg' ? 20 : 18} color={v.iconColor} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: { alignSelf: 'stretch', width: '100%' },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  disabled: { opacity: 0.5 },
});
