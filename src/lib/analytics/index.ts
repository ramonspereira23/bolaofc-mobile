/**
 * Camada de telemetria do Bolão FC.
 *
 * Esta camada intencionalmente **não** depende de nenhum SDK externo ainda.
 * Expõe uma API estável (`track`, `identify`, `reset`) que será plugada em
 * PostHog / Firebase Analytics / Amplitude na Fase 1 do plano comercial sem
 * alterar nenhuma call-site.
 *
 * Como integrar com PostHog (próximo PR):
 * 1. `npm i posthog-react-native`.
 * 2. Criar `src/lib/analytics/posthogProvider.tsx` com o Provider no raiz.
 * 3. Em vez do `devLogger` abaixo, chamar `posthog.capture(event, props)`.
 *
 * Enquanto o SDK não vem, eventos são logados no console em DEV — útil para
 * validar que os call-sites estão disparando.
 */

import type { AnalyticsEventMap, AnalyticsEventName } from './events';
import { env } from '../env';

type Props = Record<string, unknown> | undefined;

interface AnalyticsBackend {
  track: (event: string, props?: Props) => void;
  identify: (userId: string, traits?: Props) => void;
  reset: () => void;
}

type EventProps<K extends AnalyticsEventName> = AnalyticsEventMap[K] extends undefined
  ? [props?: undefined]
  : [props: AnalyticsEventMap[K]];

const devLogger: AnalyticsBackend = {
  track(event, props) {
    if (!env.isDev) return;
    if (props) {
      // eslint-disable-next-line no-console
      console.log(`[analytics] ${event}`, props);
    } else {
      // eslint-disable-next-line no-console
      console.log(`[analytics] ${event}`);
    }
  },
  identify(userId, traits) {
    if (!env.isDev) return;
    if (traits) {
      // eslint-disable-next-line no-console
      console.log(`[analytics] identify`, { userId, ...traits });
    } else {
      // eslint-disable-next-line no-console
      console.log(`[analytics] identify`, { userId });
    }
  },
  reset() {
    if (!env.isDev) return;
    // eslint-disable-next-line no-console
    console.log(`[analytics] reset`);
  },
};

let backend: AnalyticsBackend = devLogger;

/**
 * Substitui o backend padrão. Chame UMA vez, bem cedo no boot do app, quando
 * o SDK externo (PostHog) estiver pronto.
 */
export function setAnalyticsBackend(next: AnalyticsBackend): void {
  backend = next;
}

/**
 * Dispara um evento de telemetria. Tipado por `AnalyticsEventMap` — o
 * TypeScript obriga o shape correto de props no call-site.
 */
export function track<K extends AnalyticsEventName>(event: K, ...args: EventProps<K>): void {
  try {
    backend.track(event, args[0]);
  } catch {
    // telemetria nunca quebra a UX
  }
}

/**
 * Vincula o usuário atual a sessões futuras. Chame após login bem-sucedido.
 */
export function identify(userId: string, traits?: Props): void {
  try {
    backend.identify(userId, traits);
  } catch {
    /* noop */
  }
}

/**
 * Desvincula o usuário atual. Chame em logout para evitar que eventos do
 * próximo usuário caiam no perfil do anterior.
 */
export function resetAnalytics(): void {
  try {
    backend.reset();
  } catch {
    /* noop */
  }
}

export type { AnalyticsEventMap, AnalyticsEventName } from './events';
