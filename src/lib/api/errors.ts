/**
 * Tipos de erro padronizados do cliente HTTP.
 *
 * Toda chamada pelo `apiClient` que não resulta em 2xx gera um `ApiError`
 * com a categoria discriminada em `kind` e metadados úteis para a UI
 * (mensagem amigável, status HTTP, corpo original, etc.).
 *
 * As telas/hooks devem usar `isApiError(e)` para diferenciar um erro
 * esperado (rede, 401, 404, ...) de uma exceção genérica.
 */

/** Categorias possíveis de erro retornadas pelo cliente. */
export type ApiErrorKind =
  /** Falha de rede antes de receber resposta (offline, DNS, CORS, etc.). */
  | 'network'
  /** A requisição foi abortada (timeout do cliente ou cancel explícito). */
  | 'timeout'
  /** Resposta 401 (não autenticado / token inválido). */
  | 'unauthorized'
  /** Resposta 403 (autenticado, mas sem permissão). */
  | 'forbidden'
  /** Resposta 404. */
  | 'not_found'
  /** Demais 4xx (validação, conflito, etc.). */
  | 'client'
  /** Qualquer 5xx. */
  | 'server'
  /** Status não HTTP-padrão ou parse inválido. */
  | 'unknown';

/** Corpo canônico de erro do backend `palpiteiros`. Vamos consolidando. */
export interface ApiErrorBody {
  error?: string | { code?: string; message?: string };
  message?: string;
  [key: string]: unknown;
}

export class ApiError extends Error {
  override readonly name = 'ApiError';

  /** Categoria amigável para UI (ver `ApiErrorKind`). */
  readonly kind: ApiErrorKind;

  /** Status HTTP (0 quando não houve resposta, ex.: rede/timeout). */
  readonly status: number;

  /** Corpo da resposta (JSON se conseguimos parsear; texto cru caso contrário). */
  readonly body: ApiErrorBody | string | null;

  /** URL original da requisição, útil para logs/telemetria. */
  readonly url?: string;

  /** Método HTTP original. */
  readonly method?: string;

  /** Erro nativo encapsulado, quando houver (ex.: TypeError de rede). */
  override readonly cause?: unknown;

  constructor(params: {
    kind: ApiErrorKind;
    status: number;
    message: string;
    body?: ApiErrorBody | string | null;
    url?: string;
    method?: string;
    cause?: unknown;
  }) {
    super(params.message);
    this.kind = params.kind;
    this.status = params.status;
    this.body = params.body ?? null;
    this.url = params.url;
    this.method = params.method;
    this.cause = params.cause;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Extrai uma mensagem amigável do corpo de erro do backend, com fallbacks
 * previsíveis por categoria. Usado pela UI quando não há tratamento
 * específico para o endpoint.
 */
export function getApiErrorMessage(error: ApiError): string {
  const body = error.body;

  if (body && typeof body === 'object') {
    const rawError = body.error;
    if (typeof rawError === 'string' && rawError.trim()) {
      return rawError;
    }
    if (rawError && typeof rawError === 'object' && typeof rawError.message === 'string') {
      return rawError.message;
    }
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  }

  switch (error.kind) {
    case 'network':
      return 'Falha de conexão. Verifique sua internet e tente novamente.';
    case 'timeout':
      return 'O servidor demorou para responder. Tente novamente em instantes.';
    case 'unauthorized':
      return 'Sua sessão expirou. Entre novamente para continuar.';
    case 'forbidden':
      return 'Você não tem permissão para esta ação.';
    case 'not_found':
      return 'Recurso não encontrado.';
    case 'client':
      return 'Não foi possível concluir a ação. Verifique os dados e tente novamente.';
    case 'server':
      return 'Estamos com uma instabilidade no servidor. Tente novamente em instantes.';
    case 'unknown':
    default:
      return error.message || 'Ocorreu um erro inesperado.';
  }
}

/** Converte status HTTP em um `ApiErrorKind`. */
export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status >= 400 && status < 500) return 'client';
  if (status >= 500 && status < 600) return 'server';
  return 'unknown';
}
