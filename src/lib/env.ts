/**
 * Leitura centralizada de variáveis de ambiente do app.
 *
 * Regras:
 * - Apenas variáveis prefixadas com `EXPO_PUBLIC_` ficam disponíveis no
 *   bundle do cliente (Expo). Segredos NUNCA devem ser declarados aqui.
 * - Em desenvolvimento, emitimos um `console.warn` quando algo obrigatório
 *   está ausente — é melhor ver o aviso cedo do que falhar silenciosamente
 *   com `undefined` numa URL.
 * - Em produção, mantemos o comportamento defensivo: se a API base faltar,
 *   usamos uma string vazia (o cliente HTTP da fase 02 deve falhar de forma
 *   previsível, e não crashar o app inteiro).
 *
 * Android (emulador): `127.0.0.1` / `localhost` na API base apontam para o
 * próprio emulador, não para o Mac. Em `__DEV__` mapeamos para `10.0.2.2`
 * para o mesmo `.env` do iOS Simulator (`127.0.0.1` = host) funcionar.
 */

import { Platform } from 'react-native';

const DEV = __DEV__;

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  const v = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(v)) return true;
  if (['0', 'false', 'no', 'off', ''].includes(v)) return false;
  return fallback;
}

function readOptional(value: string | undefined, fallback = ''): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function readRequired(name: string, value: string | undefined): string {
  if (value && value.trim().length > 0) {
    return value.trim();
  }
  if (DEV) {
    console.warn(
      `[env] Variável obrigatória ausente: ${name}. ` +
        'Defina em .env (ou .env.local) e reinicie o Expo (`npm run start -c`).',
    );
  }
  return '';
}

/**
 * No AVD, loopback não é o host — `10.0.2.2` é o alias do Mac.
 * Em aparelho físico com `.env` errado (`127.0.0.1`), o mapeamento não resolve
 * (use o IP da LAN); não piora o caso.
 */
function resolveApiBaseForRuntime(base: string): string {
  if (!base || !DEV || Platform.OS !== 'android') {
    return base;
  }
  let candidate = base.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost') {
      return candidate;
    }
    url.hostname = '10.0.2.2';
    candidate = url.toString().replace(/\/+$/, '');
    console.warn(
      `[env] Android: EXPO_PUBLIC_PALPITEIROS_API_BASE com host "${host}" foi mapeado para ` +
        `"${candidate}" (loopback do emulador ≠ host do Mac; no iOS Simulator 127.0.0.1 é o Mac).`,
    );
    return candidate;
  } catch {
    return base.trim();
  }
}

const rawApiBase = readRequired(
  'EXPO_PUBLIC_PALPITEIROS_API_BASE',
  process.env.EXPO_PUBLIC_PALPITEIROS_API_BASE,
);

export const env = {
  /** URL base da API do repositório `palpiteiros` (ex.: http://127.0.0.1:3010). */
  apiBase: resolveApiBaseForRuntime(rawApiBase),
  /**
   * URL pública do site/app web (ex.: https://bolaofc.app).
   * Usada para montar links universais de convite, compartilhamento etc.
   * Padrão: `https://bolaofc.app`.
   */
  webBase: readOptional(process.env.EXPO_PUBLIC_WEB_BASE, 'https://bolaofc.app'),
  /**
   * Quando `true`, o app roda em **modo simulado**: login/sessão mock **e**
   * também Home, grupos, palpites, ranking etc. (`*Api` consultam dados fixos
   * em memória / AsyncStorage — **não** chamam `/api/home/stats`, `/api/groups`, …).
   *
   * **Padrão: `false`** (variável ausente ou vazia → API real). Defina
   * `EXPO_PUBLIC_USE_MOCK_AUTH=true` só para trabalhar UI sem backend ou nos
   * testes automatizados (CI injeta `true` no `.env`).
   */
  useMockAuth: readBoolean(process.env.EXPO_PUBLIC_USE_MOCK_AUTH, false),
  /** URL pública da política de privacidade (opcional). */
  privacyUrl: readOptional(
    process.env.EXPO_PUBLIC_PRIVACY_URL,
    'https://palpiteiros.app/privacidade',
  ),
  /** URL pública dos termos de uso (opcional). */
  termsUrl: readOptional(process.env.EXPO_PUBLIC_TERMS_URL, 'https://palpiteiros.app/termos'),
  /**
   * DSN do Sentry (opcional). Se vazio, o SDK permanece inativo e o
   * `errorReporting` cai no backend de console (DEV) / no-op (produção).
   * Deve ser uma URL pública do tipo `https://<key>@o<org>.ingest.sentry.io/<proj>`.
   * Nunca colocar token de autenticação de servidor aqui.
   */
  sentryDsn: readOptional(process.env.EXPO_PUBLIC_SENTRY_DSN, ''),
  /**
   * Rótulo de ambiente aplicado a todos os eventos do Sentry e metadados de
   * telemetria. Valores típicos: `development`, `preview`, `production`.
   * Padrão: `production` em release, `development` em Metro/Expo.
   */
  sentryEnvironment: readOptional(
    process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT,
    DEV ? 'development' : 'production',
  ),
  /**
   * Taxa de amostragem de Performance (`tracesSampleRate`). Deve ser um
   * número entre 0 e 1. Padrão: `0` (sem tracing). Use `0.1` em staging /
   * produção apenas se quiser dados de navegação.
   */
  sentryTracesSampleRate: readOptional(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE, '0'),
  /** True quando rodando em modo dev (Metro/Expo). */
  isDev: DEV,
} as const;

export type AppEnv = typeof env;
