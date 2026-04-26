/**
 * Camada de auth que abstrai **real** vs. **mock**.
 *
 * - Com `EXPO_PUBLIC_USE_MOCK_AUTH=false` (padrão do app) usamos o `apiClient`
 *   contra `/api/mobile/auth/*` (ver `docs/BACKEND-AUTH-MOBILE.md`).
 * - Com `EXPO_PUBLIC_USE_MOCK_AUTH=true` simulamos sessão local (UI sem backend).
 *
 * Se o backend entregar um subset menor que o documentado, ajuste apenas aqui.
 */

import { fetchAuthenticatedUser } from './meApi';
import type {
  AuthSession,
  ForgotPasswordInput,
  RegisterInput,
  SignInInput,
} from './types';
import { ApiError, apiClient, isApiError } from '../lib/api';
import { env } from '../lib/env';
import { isValidCpf } from '../lib/validation/cpf';

interface RawAuthResponse {
  user: AuthSession['user'];
  accessToken: string;
  refreshToken?: string;
  accessTokenExpiresAt?: string;
  refreshTokenExpiresAt?: string;
}

function toSession(raw: RawAuthResponse): AuthSession {
  return {
    user: raw.user,
    accessToken: raw.accessToken,
    refreshToken: raw.refreshToken,
    accessTokenExpiresAt: raw.accessTokenExpiresAt,
    refreshTokenExpiresAt: raw.refreshTokenExpiresAt,
  };
}

async function signInReal(input: SignInInput): Promise<AuthSession> {
  const raw = await apiClient.postJson<RawAuthResponse>('/api/mobile/auth/login', {
    body: input,
  });
  return toSession(raw);
}

async function registerReal(input: RegisterInput): Promise<AuthSession> {
  const raw = await apiClient.postJson<RawAuthResponse>('/api/mobile/auth/register', {
    body: input,
  });
  return toSession(raw);
}

async function signOutReal(refreshToken?: string): Promise<void> {
  try {
    await apiClient.postJson('/api/mobile/auth/logout', {
      body: refreshToken ? { refreshToken } : undefined,
    });
  } catch (err) {
    // Logout é idempotente do nosso lado: se o servidor falhar, apagamos a
    // sessão localmente de qualquer jeito.
    if (!isApiError(err) || err.kind === 'network' || err.kind === 'timeout') {
      return;
    }
  }
}

async function forgotPasswordReal(input: ForgotPasswordInput): Promise<void> {
  await apiClient.postJson('/api/mobile/auth/forgot-password', { body: input });
}

async function refreshReal(refreshToken: string): Promise<AuthSession> {
  const raw = await apiClient.postJson<RawAuthResponse>('/api/mobile/auth/refresh', {
    body: { refreshToken },
  });
  return toSession(raw);
}

// ---------------------------------------------------------------------------
// MOCK
// ---------------------------------------------------------------------------

const MOCK_PASSWORD_MIN_LENGTH = 6;

function emailToMockUser(email: string, name?: string): AuthSession['user'] {
  const trimmed = email.trim().toLowerCase();
  const id = `mock-${trimmed.replace(/[^a-z0-9]/g, '')}`;
  return {
    id,
    email: trimmed,
    name: name?.trim() || trimmed.split('@')[0] || 'Convidado',
    image: `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(id)}&size=128`,
  };
}

function mockSession(user: AuthSession['user']): AuthSession {
  const now = Date.now();
  return {
    user,
    accessToken: `mock.access.${user.id}.${now}`,
    refreshToken: `mock.refresh.${user.id}.${now}`,
    accessTokenExpiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
    refreshTokenExpiresAt: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

async function signInMock(input: SignInInput): Promise<AuthSession> {
  if (!input.email.includes('@')) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'E-mail inválido',
      body: { error: 'E-mail inválido' },
    });
  }
  if (input.password.length < MOCK_PASSWORD_MIN_LENGTH) {
    throw new ApiError({
      kind: 'unauthorized',
      status: 401,
      message: 'Credenciais inválidas',
      body: { error: 'Credenciais inválidas (mock: senha com 6+ caracteres)' },
    });
  }
  return mockSession(emailToMockUser(input.email));
}

async function registerMock(input: RegisterInput): Promise<AuthSession> {
  if (!input.name.trim()) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Nome é obrigatório',
      body: { error: 'Nome é obrigatório' },
    });
  }
  if (!isValidCpf(input.cpf)) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'CPF inválido',
      body: { error: 'CPF inválido' },
    });
  }
  return signInMock({ email: input.email, password: input.password }).then(() =>
    mockSession(emailToMockUser(input.email, input.name)),
  );
}

async function refreshMock(refreshToken?: string): Promise<AuthSession> {
  if (!refreshToken) {
    throw new ApiError({
      kind: 'unauthorized',
      status: 401,
      message: 'Refresh token ausente',
      body: { error: 'Refresh token ausente' },
    });
  }
  const userId = refreshToken.split('.')[2] ?? 'mock-user';
  return mockSession({ id: userId, email: `${userId}@mock.local`, name: 'Convidado' });
}

// ---------------------------------------------------------------------------
// Export público (escolhe real vs mock por env)
// ---------------------------------------------------------------------------

export const mobileAuthApi = {
  async signIn(input: SignInInput): Promise<AuthSession> {
    return env.useMockAuth ? signInMock(input) : signInReal(input);
  },
  async register(input: RegisterInput): Promise<AuthSession> {
    return env.useMockAuth ? registerMock(input) : registerReal(input);
  },
  async fetchMe(): Promise<AuthSession['user']> {
    if (env.useMockAuth) {
      // No mock, o user já vive dentro da sessão local; não há `/me`.
      throw new ApiError({
        kind: 'unknown',
        status: 0,
        message: 'fetchMe não usado em modo mock',
      });
    }
    return fetchAuthenticatedUser();
  },
  async signOut(refreshToken?: string): Promise<void> {
    if (env.useMockAuth) return;
    return signOutReal(refreshToken);
  },
  async refresh(refreshToken?: string): Promise<AuthSession> {
    if (!refreshToken) {
      throw new ApiError({
        kind: 'unauthorized',
        status: 401,
        message: 'Refresh token ausente',
        body: { error: 'Refresh token ausente' },
      });
    }
    return env.useMockAuth ? refreshMock(refreshToken) : refreshReal(refreshToken);
  },
  async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    if (env.useMockAuth) return;
    return forgotPasswordReal(input);
  },
  /** `true` quando o app está rodando contra o mock. */
  isMock: env.useMockAuth,
};
