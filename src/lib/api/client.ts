/**
 * Cliente HTTP centralizado para o backend Palpiteiros.
 *
 * Uso típico:
 *
 * ```ts
 * import { apiClient } from '@/lib/api';
 *
 * const groups = await apiClient.getJson<Group[]>('/api/groups');
 * await apiClient.postJson('/api/groups', { body: { name: 'Meu grupo' } });
 * ```
 *
 * Toda falha produz `ApiError` (ver `./errors.ts`). Nunca use `fetch`
 * diretamente nas telas — passe por aqui para garantir base URL, timeout,
 * cabeçalhos e erro padronizado.
 *
 * Retry/backoff (apenas falhas transitórias):
 * - Por padrão, GET recebe até **2 tentativas adicionais** com backoff
 *   `[500ms, 1500ms]` quando o erro é `network`/`timeout` ou o status é
 *   502/503/504. Outros métodos (POST/PATCH/PUT/DELETE) **não** são
 *   retentados automaticamente — evitar duplicar palpites ou criação de
 *   grupos é mais importante que estabilidade adicional aqui.
 * - Opt-out explícito: `retry: false` desliga o retry para a chamada
 *   (útil em GET não-idempotente do ponto de vista da UI).
 * - Opt-in explícito: `retry: true` ou `retry: { ... }` aplica retry em
 *   qualquer método — use só quando você tem certeza de que a operação é
 *   idempotente no backend.
 */

import { ZodError, type ZodType } from 'zod';

import { env } from '../env';
import { captureException } from '../errorReporting';
import { getAuthHeaders } from './auth-headers';
import { ApiError, isApiError, kindFromStatus, type ApiErrorBody } from './errors';
import { attemptTokenRefresh } from './refresh';
import { notifyUnauthorized } from './unauthorized';

/** Timeout padrão (ms) de uma requisição; pode ser sobrescrito por chamada. */
export const DEFAULT_TIMEOUT_MS = 25_000;

/**
 * Backoff padrão entre tentativas adicionais (ms). Total de até 3 execuções:
 * 1 inicial + 2 retries → delays aplicados antes do retry #1 e #2.
 */
export const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [500, 1500];

/** Máximo absoluto de tentativas adicionais — salvaguarda contra abuso. */
const MAX_RETRY_ATTEMPTS = 2;

/** Status HTTP considerados transitórios e seguros para retry em GET. */
const TRANSIENT_STATUS = new Set([502, 503, 504]);

/**
 * Reporta ao Sentry apenas falhas de API consideradas *importantes*:
 * - 5xx do backend (bugs reais do servidor).
 * - Parse de JSON / schema Zod inválido (contrato quebrado).
 *
 * Não reportamos 4xx esperados, timeouts ou falhas de rede — esses são
 * cenários comuns de conectividade/cliente que já cobrimos com toasts.
 */
function reportImportantApiError(error: ApiError): void {
  const status = error.status ?? 0;
  const isServerError = status >= 500;
  const isContractIssue = error.kind === 'unknown';
  if (!isServerError && !isContractIssue) return;
  captureException(error, {
    where: 'apiClient',
    method: error.method,
    path: error.url,
    status,
    kind: error.kind,
  });
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Configuração granular de retry/backoff para uma chamada específica. */
export interface RetryConfig {
  /** Tentativas **adicionais** após a primeira. Clamp em `[0, MAX_RETRY_ATTEMPTS]`. */
  attempts?: number;
  /** Delay em ms antes de cada retry. Se houver menos entradas que retries, o último valor é reutilizado. */
  delaysMs?: readonly number[];
}

export interface RequestOptions<TResponse> {
  /** Corpo a enviar. Para métodos sem corpo (GET/DELETE) é ignorado. */
  body?: unknown;
  /** Timeout em milissegundos (padrão: `DEFAULT_TIMEOUT_MS`). */
  timeoutMs?: number;
  /** `AbortSignal` opcional do chamador (cancelamento manual). */
  signal?: AbortSignal;
  /** Cabeçalhos extras (mesclados sobre os padrões). */
  headers?: Record<string, string>;
  /** Query string. Valores `undefined`/`null` são omitidos. */
  query?: Record<string, string | number | boolean | null | undefined>;
  /**
   * Schema Zod para validar a resposta em runtime. Se fornecido, o método
   * retorna `z.infer<typeof schema>` ou lança `ApiError(kind='unknown')`
   * em caso de parse inválido.
   */
  schema?: ZodType<TResponse>;
  /**
   * Controle de retry/backoff.
   * - Ausente: usa o default do método (GET retenta, demais não).
   * - `false`: opt-out explícito, sem retry.
   * - `true`: força retry com defaults mesmo em POST/PATCH/DELETE (use com cautela: só para operações idempotentes).
   * - `RetryConfig`: sobrescreve tentativas e/ou backoff.
   */
  retry?: boolean | RetryConfig;
}

function joinUrl(base: string, path: string): string {
  if (!base) return path;
  const normalizedBase = base.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function buildQueryString(query: RequestOptions<unknown>['query']): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

async function readBodySafe(response: Response): Promise<ApiErrorBody | string | null> {
  const contentType = response.headers.get('content-type') ?? '';
  try {
    if (contentType.includes('application/json')) {
      return (await response.json()) as ApiErrorBody;
    }
    const text = await response.text();
    return text || null;
  } catch {
    return null;
  }
}

function clampAttempts(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  const rounded = Math.trunc(value);
  if (rounded <= 0) return 0;
  if (rounded > MAX_RETRY_ATTEMPTS) return MAX_RETRY_ATTEMPTS;
  return rounded;
}

/**
 * Decide se uma chamada deve ganhar retry automático. Regras:
 * - `retry === false` → nunca retenta.
 * - `retry === true` ou `RetryConfig` → força retry (usa defaults quando omitido).
 * - Sem `retry` no options → só GET ganha retry automático.
 */
function resolveRetryConfig(
  method: HttpMethod,
  option: RequestOptions<unknown>['retry'],
): RetryConfig | null {
  if (option === false) return null;

  if (option === true) {
    return { attempts: MAX_RETRY_ATTEMPTS, delaysMs: DEFAULT_RETRY_DELAYS_MS };
  }

  if (option && typeof option === 'object') {
    const attempts = clampAttempts(option.attempts, MAX_RETRY_ATTEMPTS);
    if (attempts === 0) return null;
    const delaysMs = option.delaysMs && option.delaysMs.length > 0
      ? option.delaysMs
      : DEFAULT_RETRY_DELAYS_MS;
    return { attempts, delaysMs };
  }

  // Default: apenas GET recebe retry automático. POST/PATCH/PUT/DELETE podem
  // ter efeitos colaterais no backend (criação de grupo, envio de palpite,
  // saída de grupo) — repetir automaticamente pode duplicar ações.
  if (method !== 'GET') return null;
  return { attempts: MAX_RETRY_ATTEMPTS, delaysMs: DEFAULT_RETRY_DELAYS_MS };
}

/** Classifica se um erro é transitório (e portanto retry-seguro). */
function isTransientError(err: unknown): boolean {
  if (!isApiError(err)) return false;
  if (err.kind === 'network' || err.kind === 'timeout') return true;
  if (TRANSIENT_STATUS.has(err.status)) return true;
  return false;
}

function pickDelay(config: RetryConfig, retryIndex: number): number {
  const delays = config.delaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  if (delays.length === 0) return DEFAULT_RETRY_DELAYS_MS[0] ?? 500;
  const idx = Math.min(retryIndex, delays.length - 1);
  const value = delays[idx];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('aborted'));
      return;
    }
    const handle = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(handle);
      reject(signal?.reason ?? new Error('aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

interface RawRequestArgs {
  method: HttpMethod;
  path: string;
  options: RequestOptions<unknown>;
  isRefreshRetry?: boolean;
}

/**
 * Executa **uma tentativa** da requisição. Mantém intacta a lógica de
 * refresh em 401 (que já é uma retentativa interna, ortogonal ao retry de
 * rede/5xx). Não reporta erros — o orquestrador externo decide se o erro
 * vira Sentry (só depois do último retry, evita ruído).
 */
async function singleAttempt<TResponse>({
  method,
  path,
  options,
  isRefreshRetry = false,
}: RawRequestArgs): Promise<TResponse> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, signal, headers, query, schema } = options;

  const base = env.apiBase;
  const url = `${joinUrl(base, path)}${buildQueryString(query)}`;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);

  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutHandle);
      controller.abort(signal.reason);
    } else {
      signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
    }
  }

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...getAuthHeaders(),
    ...(headers ?? {}),
  };

  let serializedBody: BodyInit | undefined;
  if (body !== undefined && method !== 'GET' && method !== 'DELETE') {
    if (
      typeof body === 'string' ||
      body instanceof FormData ||
      body instanceof Blob ||
      body instanceof ArrayBuffer
    ) {
      serializedBody = body as BodyInit;
    } else {
      serializedBody = JSON.stringify(body);
      if (!requestHeaders['Content-Type']) {
        requestHeaders['Content-Type'] = 'application/json';
      }
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: serializedBody,
      signal: controller.signal,
    });
  } catch (cause) {
    clearTimeout(timeoutHandle);
    if (env.isDev) {
      console.warn(`[api] fetch failed ${method} ${url}`, cause);
    }
    // Hermes/React Native não expõe `DOMException`; não use `instanceof DOMException`.
    const causeName =
      cause != null && typeof cause === 'object' && 'name' in cause
        ? String((cause as { name?: unknown }).name)
        : '';
    const isAbort = causeName === 'AbortError';
    if (isAbort) {
      const aborted = controller.signal.aborted;
      const kind = aborted ? 'timeout' : 'network';
      throw new ApiError({
        kind,
        status: 0,
        message:
          kind === 'timeout'
            ? `Tempo esgotado ao chamar ${method} ${path}`
            : `Requisição cancelada para ${method} ${path}`,
        url,
        method,
        cause,
      });
    }
    throw new ApiError({
      kind: 'network',
      status: 0,
      message: `Falha de rede ao chamar ${method} ${path}`,
      url,
      method,
      cause,
    });
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!response.ok) {
    const body = await readBodySafe(response);
    if (
      response.status === 401 &&
      !isRefreshRetry &&
      !path.startsWith('/api/mobile/auth/') &&
      (await attemptTokenRefresh())
    ) {
      return singleAttempt<TResponse>({
        method,
        path,
        options,
        isRefreshRetry: true,
      });
    }
    if (response.status === 401) {
      notifyUnauthorized();
    }
    throw new ApiError({
      kind: kindFromStatus(response.status),
      status: response.status,
      body,
      message: `Requisição ${method} ${path} falhou com status ${response.status}`,
      url,
      method,
    });
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }

  const contentType = response.headers.get('content-type') ?? '';
  let data: unknown;
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch (cause) {
      throw new ApiError({
        kind: 'unknown',
        status: response.status,
        message: `Resposta de ${method} ${path} não é JSON válido`,
        url,
        method,
        cause,
      });
    }
  } else {
    data = (await response.text()) as unknown;
  }

  if (schema) {
    try {
      return schema.parse(data) as TResponse;
    } catch (cause) {
      const message =
        cause instanceof ZodError
          ? `Resposta de ${method} ${path} não bate com o schema esperado`
          : `Falha ao validar resposta de ${method} ${path}`;
      throw new ApiError({
        kind: 'unknown',
        status: response.status,
        message,
        url,
        method,
        cause,
      });
    }
  }

  return data as TResponse;
}

/**
 * Orquestrador externo: executa `singleAttempt` com retry/backoff conforme
 * a política resolvida para o método e `options.retry`. Só reporta o erro
 * final ao Sentry (via `reportImportantApiError`) — tentativas intermediárias
 * são silenciosas para evitar ruído de alertas.
 */
async function rawRequest<TResponse>(args: RawRequestArgs): Promise<TResponse> {
  const retryConfig = resolveRetryConfig(args.method, args.options.retry);
  const totalAttempts = 1 + (retryConfig?.attempts ?? 0);
  const userSignal = args.options.signal;

  let lastError: unknown;
  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    try {
      return await singleAttempt<TResponse>(args);
    } catch (err) {
      lastError = err;
      const isLastAttempt = attempt === totalAttempts - 1;
      const userCancelled = userSignal?.aborted === true;
      const canRetry = !!retryConfig && !isLastAttempt && !userCancelled && isTransientError(err);
      if (!canRetry) {
        if (isApiError(err)) {
          reportImportantApiError(err);
        }
        throw err;
      }
      const delayMs = pickDelay(retryConfig, attempt);
      if (env.isDev) {
        const status = isApiError(err) ? err.status : 0;
        const kind = isApiError(err) ? err.kind : 'unknown';
        console.info(
          `[api] retry ${args.method} ${args.path} em ${delayMs}ms (tentativa ${attempt + 2}/${totalAttempts}, kind=${kind}, status=${status})`,
        );
      }
      try {
        await sleep(delayMs, userSignal);
      } catch (sleepErr) {
        // Cancelamento durante o backoff: preservar o erro original da API
        // (mais informativo que "aborted"), mas respeitar o cancelamento.
        if (isApiError(err)) reportImportantApiError(err);
        throw err instanceof Error ? err : sleepErr;
      }
    }
  }
  // Teoricamente inalcançável (o loop sempre retorna ou lança), mas o TS
  // exige uma saída.
  throw lastError;
}

export const apiClient = {
  getJson<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    return rawRequest<T>({ method: 'GET', path, options: options as RequestOptions<unknown> });
  },
  postJson<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    return rawRequest<T>({ method: 'POST', path, options: options as RequestOptions<unknown> });
  },
  patchJson<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    return rawRequest<T>({ method: 'PATCH', path, options: options as RequestOptions<unknown> });
  },
  putJson<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    return rawRequest<T>({ method: 'PUT', path, options: options as RequestOptions<unknown> });
  },
  deleteJson<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    return rawRequest<T>({ method: 'DELETE', path, options: options as RequestOptions<unknown> });
  },
};

export type ApiClient = typeof apiClient;
