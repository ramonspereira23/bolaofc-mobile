/**
 * Hook de toast unificado para o DS.
 *
 * Internamente reusa o `<ToastProvider>` já montado em `app/_layout.tsx`
 * (`src/components/Toast.tsx`). Expomos a API na convenção solicitada pela
 * Fase 08: `showToast(message, { type, duration })` além dos atalhos
 * `success/info/error/warning`.
 *
 * Use sempre a partir daqui (`@/components/ui`) — o arquivo base pode trocar
 * de implementação (ex.: migrar para uma lib) sem tocar nos call sites.
 */
import { useMemo } from 'react';

import { useToast as useToastBase, type ToastTone } from '../Toast';

export type ToastType = ToastTone;

export interface ShowToastOptions {
  type?: ToastType;
  duration?: number;
}

export interface UseToastApi {
  showToast: (message: string, options?: ShowToastOptions) => void;
  success: (message: string, durationMs?: number) => void;
  error: (message: string, durationMs?: number) => void;
  warning: (message: string, durationMs?: number) => void;
  info: (message: string, durationMs?: number) => void;
}

export function useToast(): UseToastApi {
  const base = useToastBase();
  return useMemo<UseToastApi>(
    () => ({
      showToast: (message, options) =>
        base.show({
          message,
          tone: options?.type ?? 'info',
          durationMs: options?.duration,
        }),
      success: base.success,
      error: base.error,
      warning: base.warning,
      info: base.info,
    }),
    [base],
  );
}

export { ToastProvider as AppToastProvider } from '../Toast';
