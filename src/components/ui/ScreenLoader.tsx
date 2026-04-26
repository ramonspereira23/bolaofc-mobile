/**
 * Loader global premium — full-screen dark com spinner verde centralizado.
 *
 * Usado em `app/_layout.tsx` durante o bootstrap (fontes, auth, onboarding)
 * e como fallback em qualquer gate de navegação. Evita "flash branco" em
 * transições de rota.
 */
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { appDs, spacing } from '../../theme';

export interface ScreenLoaderProps {
  label?: string;
}

export function ScreenLoader({ label }: ScreenLoaderProps) {
  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={appDs.primary} />
      {label ? (
        <AppText variant="body" color={appDs.textSecondary} style={styles.label}>
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: appDs.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  label: {
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
