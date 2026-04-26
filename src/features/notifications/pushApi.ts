/**
 * Client para o endpoint backend de registro de device tokens.
 *
 * ENDPOINT AINDA NÃO EXISTE NO BACKEND. Contrato proposto (ver
 * docs/BLOQUEIOS-BACKEND.md):
 *
 *   POST /api/mobile/devices
 *   body: { token, platform, locale?, appVersion? }
 *   resp: 204
 *
 * Até lá, esta função retorna `{ skipped: true }` para que o flow de UI
 * (prompt → permissão concedida → "ativação confirmada") continue
 * funcionando end-to-end sem travar.
 */

import type { PushRegistrationPayload } from './types';
import { apiClient, isApiError } from '../../lib/api';
import { env } from '../../lib/env';
import { captureException } from '../../lib/errorReporting';

export interface PushRegistrationResult {
  registered: boolean;
  skipped?: boolean;
  error?: string;
}

export async function registerPushToken(
  payload: PushRegistrationPayload,
): Promise<PushRegistrationResult> {
  if (env.useMockAuth) {
    return { registered: false, skipped: true };
  }
  try {
    await apiClient.postJson<null>('/api/mobile/devices', { body: payload });
    return { registered: true };
  } catch (err) {
    if (isApiError(err) && err.status === 404) {
      return { registered: false, skipped: true };
    }
    captureException(err, { where: 'registerPushToken' });
    return { registered: false, error: 'Falha ao registrar device para push.' };
  }
}
