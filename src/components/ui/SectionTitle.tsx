/**
 * Título padrão de seção.
 *
 * Renderiza:
 * - Eyebrow em uppercase (variant `label`) na esquerda
 * - Ação opcional (texto + ícone) na direita
 * - `caption` embaixo (opcional) para contexto curto
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { Pressable } from './RNPressable';
import { appDs, spacing } from '../../theme';

export interface SectionTitleAction {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel?: string;
}

export interface SectionTitleProps {
  title: string;
  caption?: string;
  action?: SectionTitleAction;
  /** Cor customizada do título (ex.: highlights roxo). */
  color?: string;
  style?: ViewStyle;
}

export function SectionTitle({ title, caption, action, color, style }: SectionTitleProps) {
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row}>
        <AppText variant="label" color={color ?? appDs.textMuted} style={styles.title}>
          {title}
        </AppText>
        {action ? (
          <Pressable
            onPress={action.onPress}
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel ?? action.label}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            hitSlop={8}
          >
            <AppText variant="bodyStrong" color={appDs.primary}>
              {action.label}
            </AppText>
            {action.icon ? (
              <Ionicons name={action.icon} size={14} color={appDs.primary} />
            ) : null}
          </Pressable>
        ) : null}
      </View>
      {caption ? (
        <AppText variant="caption" style={styles.caption}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { flex: 1 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pressed: { opacity: 0.7 },
  caption: {
    marginTop: 2,
  },
});
