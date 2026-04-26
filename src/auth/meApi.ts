/**
 * Serviço único para ler o usuário autenticado (`GET /api/me`).
 *
 * Até aqui, o mesmo endpoint era chamado em dois lugares:
 * - `src/auth/mobileAuthApi.ts` (`fetchMe`, hoje utilizado apenas como
 *   reserva para rehidratar sessão).
 * - `src/features/profile/profileApi.ts` (`fetchMe`, chamado internamente
 *   por `updateProfile` quando o PATCH não devolve o usuário atualizado).
 *
 * Consolidamos a chamada real aqui para termos **uma única porta de entrada**
 * ao endpoint: mesmo path, mesmos headers (via `apiClient`), mesma política
 * de retry/backoff e reporting. Os callers continuam responsáveis por
 * decidir entre caminho real vs. mock (pelo `env.useMockAuth`); este módulo
 * é apenas o "real".
 */

import type { AuthUser } from './types';
import { apiClient } from '../lib/api';

/**
 * Executa `GET /api/me` no backend Palpiteiros e devolve o usuário
 * autenticado conforme `AuthUser`. Qualquer falha vem como `ApiError`
 * padronizado (cliente HTTP central).
 */
export async function fetchAuthenticatedUser(): Promise<AuthUser> {
  return apiClient.getJson<AuthUser>('/api/me');
}
