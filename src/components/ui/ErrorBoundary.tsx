/**
 * Error boundary minimalista dark.
 *
 * Protege o app de crashes de render: captura erros, reporta via
 * `errorReporting` (Sentry-compat) e oferece botão "Tentar novamente"
 * para recuperar sem reload completo. Usado em `app/_layout.tsx`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Pressable } from './RNPressable';
import { captureException } from '../../lib/errorReporting';
import { appDs, radius, spacing } from '../../theme';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Callback opcional para integrar com telemetria/toast externos. */
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    captureException(error, { componentStack: info.componentStack });
    this.props.onError?.(error, info);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root}>
        <View style={styles.iconOrb}>
          <Ionicons name="alert-circle" size={40} color={appDs.orange} />
        </View>
        <AppText variant="title" style={styles.title}>
          Algo deu errado
        </AppText>
        <AppText variant="body" color={appDs.textSecondary} style={styles.body}>
          Tivemos um problema inesperado ao carregar esta tela. Já registramos o
          erro — tente novamente ou volte daqui a pouco.
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tentar novamente"
          onPress={this.handleRetry}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.88 }]}
        >
          <Ionicons name="refresh" size={18} color={appDs.textOnPrimary} />
          <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
            Tentar novamente
          </AppText>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: appDs.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  iconOrb: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(251, 146, 60, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
    maxWidth: 320,
  },
  cta: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: appDs.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
  },
});
