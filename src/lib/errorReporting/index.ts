/**
 * Crash/error reporting do Bolão FC — integrado ao Sentry React Native.
 *
 * Responsabilidades:
 * - Inicializar o SDK do Sentry uma única vez (`initErrorReporting`), com
 *   tags padrão do app (`app`, `environment`, `platform`) e scrub agressivo
 *   de dados sensíveis.
 * - Expor API estável (`captureException`, `captureMessage`,
 *   `setErrorReportingUser`, `clearErrorReportingUser`) usada por
 *   `ErrorBoundary`, hooks de push e camada de autenticação.
 * - Degradar graciosamente: se `sentryDsn` não estiver configurado, o SDK
 *   fica em modo no-op e continuamos com logs apenas em desenvolvimento —
 *   assim um build de produção sem DSN nunca crasha nem vaza nada.
 *
 * Segurança:
 * - `beforeSend` remove cabeçalhos `Authorization`/`Cookie` e trechos que
 *   aparentem token antes do evento ser enviado (defesa em profundidade
 *   mesmo que o Sentry já faça scrubbing padrão).
 * - Nunca envia tokens (`accessToken`, `refreshToken`) ou senhas, mesmo se
 *   vierem em `extra`/`context`.
 */

import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

import { env } from '../env';

export interface ErrorReportingUser {
  id: string;
  email?: string;
}

type ErrorContext = Record<string, unknown>;

const APP_TAG = 'bolao-fc-mobile';

const SENSITIVE_HEADER_PATTERNS = [/^authorization$/i, /^cookie$/i, /^x-auth/i, /^x-api-key$/i];

const SENSITIVE_KEY_PATTERNS = [
  /token/i,
  /password/i,
  /secret/i,
  /authorization/i,
  /cookie/i,
  /refresh/i,
];

let initialized = false;
let sentryEnabled = false;

/**
 * Remove chaves sensíveis de um objeto qualquer de forma recursiva sem
 * mutar o original. Retorna um clone com valores mascarados para que o
 * payload enviado ao Sentry nunca contenha tokens/cabeçalhos de auth.
 */
function scrubValue(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (depth > 6) return '[truncated]';
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      const shouldMaskHeader = SENSITIVE_HEADER_PATTERNS.some((re) => re.test(key));
      const shouldMaskKey = SENSITIVE_KEY_PATTERNS.some((re) => re.test(key));
      if (shouldMaskHeader || shouldMaskKey) {
        out[key] = '[redacted]';
        continue;
      }
      out[key] = scrubValue(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

function scrubEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent | null {
  try {
    if (event.request?.headers) {
      event.request.headers = scrubValue(event.request.headers) as unknown as Record<
        string,
        string
      >;
    }
    if (event.request && 'cookies' in event.request && event.request.cookies) {
      (event.request as { cookies?: unknown }).cookies = '[redacted]';
    }
    if (event.extra) {
      event.extra = scrubValue(event.extra) as Record<string, unknown>;
    }
    if (event.contexts) {
      event.contexts = scrubValue(event.contexts) as Record<string, Record<string, unknown>>;
    }
    if (event.breadcrumbs) {
      event.breadcrumbs = event.breadcrumbs.map((crumb) => ({
        ...crumb,
        data: crumb.data ? (scrubValue(crumb.data) as Record<string, unknown>) : crumb.data,
      }));
    }
    return event;
  } catch {
    // Se algo quebrar no scrub, preferimos não enviar o evento a enviá-lo
    // sem scrub. Reporter de erro nunca pode vazar dados sensíveis.
    return null;
  }
}

function parseSampleRate(raw: string): number {
  const num = Number.parseFloat(raw);
  if (!Number.isFinite(num)) return 0;
  if (num < 0) return 0;
  if (num > 1) return 1;
  return num;
}

/**
 * Inicializa o SDK do Sentry. Idempotente: chamar mais de uma vez é no-op.
 * Deve ser chamado o mais cedo possível no ciclo de vida do app — hoje em
 * `app/_layout.tsx` antes do primeiro render.
 */
export function initErrorReporting(): void {
  if (initialized) return;
  initialized = true;

  if (!env.sentryDsn) {
    if (env.isDev) {
      console.warn(
        '[errorReporting] EXPO_PUBLIC_SENTRY_DSN ausente — Sentry desabilitado. ' +
          'Defina a DSN em .env (ou no profile EAS) para habilitar crash reporting.',
      );
    }
    return;
  }

  try {
    Sentry.init({
      dsn: env.sentryDsn,
      environment: env.sentryEnvironment || (env.isDev ? 'development' : 'production'),
      enableAutoSessionTracking: true,
      // Em produção evitamos spam do console do usuário final; em DEV
      // deixamos o SDK falar para facilitar diagnóstico local.
      debug: env.isDev,
      // Tracing é opt-in via env. Padrão 0 (sem overhead de performance).
      tracesSampleRate: parseSampleRate(env.sentryTracesSampleRate),
      // Desliga envio de PII do device (e.g. IP). Usuário identificado só
      // aparece quando chamamos `setErrorReportingUser` explicitamente.
      sendDefaultPii: false,
      beforeSend: scrubEvent,
    });
    Sentry.setTag('app', APP_TAG);
    Sentry.setTag('platform', Platform.OS);
    Sentry.setTag('environment', env.sentryEnvironment || (env.isDev ? 'development' : 'production'));
    sentryEnabled = true;
  } catch (err) {
    sentryEnabled = false;
    if (env.isDev) {
      console.warn('[errorReporting] Falha ao inicializar Sentry:', err);
    }
  }
}

/**
 * Captura uma exceção. `context` vira `extra` no Sentry (sempre scrubbed).
 * Nunca propaga erros: um bug no reporter não pode derrubar o app.
 */
export function captureException(err: unknown, context?: ErrorContext): void {
  try {
    const safeContext = context ? (scrubValue(context) as ErrorContext) : undefined;
    if (sentryEnabled) {
      Sentry.captureException(err, safeContext ? { extra: safeContext } : undefined);
      return;
    }
    if (env.isDev) {
      console.error('[errorReporting]', err, safeContext ?? {});
    }
  } catch {
    /* noop — reporter nunca pode quebrar o app */
  }
}

/**
 * Captura uma mensagem informativa/alerta. Útil para casos onde não há
 * exceção mas queremos saber que algo importante aconteceu (e.g. logout
 * com erro inesperado do backend).
 */
export function captureMessage(message: string, context?: ErrorContext): void {
  try {
    const safeContext = context ? (scrubValue(context) as ErrorContext) : undefined;
    if (sentryEnabled) {
      Sentry.captureMessage(message, safeContext ? { extra: safeContext } : undefined);
      return;
    }
    if (env.isDev) {
      console.warn('[errorReporting]', message, safeContext ?? {});
    }
  } catch {
    /* noop */
  }
}

/**
 * Associa usuário atual ao escopo global do Sentry. Só enviamos `id` e
 * `email` — demais atributos ficam de fora para minimizar PII.
 * Passe `null` (ou chame `clearErrorReportingUser`) ao fazer logout.
 */
export function setErrorReportingUser(user: ErrorReportingUser | null): void {
  try {
    if (!sentryEnabled) {
      if (env.isDev) {
        console.warn('[errorReporting] setUser', user);
      }
      return;
    }
    if (!user) {
      Sentry.setUser(null);
      return;
    }
    Sentry.setUser({ id: user.id, email: user.email });
  } catch {
    /* noop */
  }
}

/** Atalho semântico para logout: limpa qualquer usuário do escopo global. */
export function clearErrorReportingUser(): void {
  setErrorReportingUser(null);
}

/**
 * Wrapper oficial do Sentry para o componente raiz. Em ambientes sem DSN
 * configurada o Sentry ainda expõe `wrap` (retorna o componente original),
 * então é seguro aplicar sempre.
 */
export const wrapRootComponent = Sentry.wrap;
