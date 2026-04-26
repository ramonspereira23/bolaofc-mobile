/**
 * Escudo circular com iniciais do grupo.
 *
 * Uso: avatar premium dos grupos em listas (`GroupListItem`) e ficha
 * (`GroupHeroCard`). Mantém consistência visual quando o backend ainda
 * não fornecer logotipo/asset próprio.
 */
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from '../../../components/ui';
import { appDs } from '../../../theme';

export interface GroupInitialsShieldProps {
  name: string;
  size?: number;
  isActive?: boolean;
  style?: ViewStyle;
}

function computeInitials(name: string): string {
  const tokens = name.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '?';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return (tokens[0][0] + tokens[tokens.length - 1][0]).toUpperCase();
}

export function GroupInitialsShield({
  name,
  size = 48,
  isActive = false,
  style,
}: GroupInitialsShieldProps) {
  const initials = computeInitials(name);
  const fontSize = Math.round(size * 0.38);
  return (
    <View
      style={[
        styles.shield,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: appDs.primaryDim,
          borderColor: isActive ? appDs.borderStrong : appDs.border,
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <AppText
        variant="bodyStrong"
        color={appDs.primary}
        style={{ fontSize, lineHeight: fontSize + 2 }}
      >
        {initials}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  shield: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
