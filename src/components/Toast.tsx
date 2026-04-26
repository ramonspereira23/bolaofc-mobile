import { Ionicons } from '@expo/vector-icons';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, StyleSheet, Text } from 'react-native';

import { Pressable } from './ui/RNPressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, typography } from '../theme';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

interface ToastShape {
  id: number;
  message: string;
  tone: ToastTone;
  durationMs: number;
}

interface ShowToastInput {
  message: string;
  tone?: ToastTone;
  durationMs?: number;
}

interface ToastContextValue {
  show: (input: ShowToastInput) => void;
  success: (message: string, durationMs?: number) => void;
  error: (message: string, durationMs?: number) => void;
  warning: (message: string, durationMs?: number) => void;
  info: (message: string, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION = 3200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastShape | null>(null);
  const idRef = useRef(0);
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -20, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const show = useCallback(
    ({ message, tone = 'info', durationMs = DEFAULT_DURATION }: ShowToastInput) => {
      idRef.current += 1;
      const next: ToastShape = { id: idRef.current, message, tone, durationMs };
      setToast(next);
      opacity.setValue(0);
      translateY.setValue(-20);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start();
    },
    [opacity, translateY],
  );

  useEffect(() => {
    if (!toast) return;
    const handle = setTimeout(hide, toast.durationMs);
    return () => clearTimeout(handle);
  }, [toast, hide]);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (message, durationMs) => show({ message, tone: 'success', durationMs }),
      error: (message, durationMs) => show({ message, tone: 'error', durationMs }),
      warning: (message, durationMs) => show({ message, tone: 'warning', durationMs }),
      info: (message, durationMs) => show({ message, tone: 'info', durationMs }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrap,
            {
              top: insets.top + spacing.sm,
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <Pressable onPress={hide} style={[styles.toast, toneStyles[toast.tone].container]}>
            <Ionicons
              name={toneStyles[toast.tone].icon}
              size={18}
              color={toneStyles[toast.tone].fg}
            />
            <Text style={[styles.message, { color: toneStyles[toast.tone].fg }]} numberOfLines={3}>
              {toast.message}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast precisa ser usado dentro de <ToastProvider>.');
  }
  return ctx;
}

const toneStyles: Record<
  ToastTone,
  { container: { backgroundColor: string; borderColor: string }; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  success: {
    container: { backgroundColor: '#14532d', borderColor: '#166534' },
    fg: '#dcfce7',
    icon: 'checkmark-circle',
  },
  error: {
    container: { backgroundColor: '#7f1d1d', borderColor: '#991b1b' },
    fg: '#fecaca',
    icon: 'alert-circle',
  },
  warning: {
    container: { backgroundColor: '#92400e', borderColor: '#b45309' },
    fg: '#fef3c7',
    icon: 'warning',
  },
  info: {
    container: { backgroundColor: '#1e293b', borderColor: '#334155' },
    fg: '#e2e8f0',
    icon: 'information-circle',
  },
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    zIndex: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    maxWidth: 520,
    minWidth: 240,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  message: {
    ...typography.body,
    flex: 1,
    fontWeight: '600',
  },
});
