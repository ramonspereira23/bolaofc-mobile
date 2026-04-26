/**
 * Feedback tátil padronizado — API estável.
 *
 * Usamos `Vibration` da `react-native` (nativa, sem pacote novo) com padrões
 * pensados para serem reconhecíveis sem serem invasivos:
 * - `tap`     → 10ms       (feedback leve em qualquer Pressable)
 * - `success` → [0,30,40,30] (confirmação — salvar, concluir)
 * - `warning` → [0,60]     (alerta curto — algo precisa de atenção)
 * - `error`   → [0,100,50,100] (erro/falha — mutação rejeitada)
 *
 * Se o projeto migrar para `expo-haptics`, basta trocar a implementação interna
 * — a API pública (`tap/success/warning/error`) se mantém.
 *
 * Regras:
 * - Nunca bloqueia UX: falhas caem silentemente.
 * - Em web vira no-op.
 */

import { Platform, Vibration } from 'react-native';

type Intensity = 'tap' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

const patterns: Record<Intensity, number | number[]> = {
  tap: 10,
  medium: 20,
  heavy: 35,
  success: [0, 30, 40, 30],
  warning: [0, 60],
  error: [0, 100, 50, 100],
};

function vibrate(intensity: Intensity): void {
  try {
    if (Platform.OS === 'web') return;
    const pattern = patterns[intensity];
    Vibration.vibrate(pattern);
  } catch {
    /* noop */
  }
}

export const haptics = {
  tap: () => vibrate('tap'),
  medium: () => vibrate('medium'),
  heavy: () => vibrate('heavy'),
  success: () => vibrate('success'),
  warning: () => vibrate('warning'),
  error: () => vibrate('error'),
};
