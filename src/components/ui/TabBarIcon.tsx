/**
 * Ícone da tab bar premium.
 *
 * Quando `focused`, envolve o ícone em um halo `appDs.primaryDim` circular
 * (32x32) para evidenciar a aba ativa sem depender apenas da cor.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { appDs } from '../../theme';

export interface TabBarIconProps {
  name: keyof typeof Ionicons.glyphMap;
  focused: boolean;
  color: string;
  /** Tamanho do ícone (px). Padrão: 22. */
  size?: number;
}

export function TabBarIcon({ name, focused, color, size = 22 }: TabBarIconProps) {
  return (
    <View style={[styles.wrapper, focused && styles.wrapperFocused]}>
      <Ionicons name={name} size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapperFocused: {
    backgroundColor: appDs.primaryDim,
  },
});
