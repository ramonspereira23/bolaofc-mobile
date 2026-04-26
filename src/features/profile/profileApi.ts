/**
 * API de perfil do usuário autenticado.
 *
 * Contrato conceitual:
 * - `GET /api/me`                 → dados do usuário autenticado.
 * - `PATCH /api/me`               → edita perfil (`{ name }` no MVP).
 * - `PATCH /api/me/password`      → troca senha (`{ currentPassword, newPassword }`).
 *
 * Como nem sempre esses endpoints existem/estão prontos no backend, fazemos
 * um sondagem simples a partir do 404/501 quando em modo real. Em modo mock
 * assumimos que tudo está disponível.
 */

import type {
  ChangePasswordInput,
  ProfileApiCapabilities,
  ProfileUser,
  UpdateProfileInput,
} from './types';
import { fetchAuthenticatedUser } from '../../auth/meApi';
import type { AuthUser } from '../../auth/types';
import { ApiError, apiClient, getApiErrorMessage } from '../../lib/api';
import { env } from '../../lib/env';

// ---------------------------------------------------------------------------
// Real
// ---------------------------------------------------------------------------

async function updateProfileReal(input: UpdateProfileInput): Promise<ProfileUser> {
  const name = input.name?.trim();
  const phone = input.phone?.replace(/\D/g, '').trim() || undefined;
  const cpf = input.cpf?.replace(/\D/g, '').trim() || undefined;
  try {
    const response = await apiClient.patchJson<ProfileUser | { success?: boolean }>('/api/me', {
      body: {
        ...(name ? { name } : {}),
        ...(input.avatarPreset !== undefined ? { avatarPreset: input.avatarPreset } : {}),
        ...(phone ? { phone } : {}),
        ...(cpf ? { cpf } : {}),
      },
    });
    if ('id' in response) {
      return response;
    }
    // Quando o backend responde `{ success: true }` em vez do usuário, caímos
    // na fonte única de verdade (`GET /api/me`) para refletir o estado real.
    return fetchAuthenticatedUser();
  } catch (err) {
    // O backend pode recusar o PATCH com "nenhum campo para atualizar" quando
    // os dados já estão salvos (ex.: sessão desatualizada). Nesse caso tratamos
    // como sucesso e buscamos o perfil atual para sincronizar a sessão.
    if (
      err instanceof ApiError &&
      err.kind === 'client' &&
      /nenhum campo|no field|nothing to update/i.test(getApiErrorMessage(err))
    ) {
      return fetchAuthenticatedUser();
    }
    throw err;
  }
}

async function changePasswordReal(input: ChangePasswordInput): Promise<void> {
  const { confirmPassword, newPassword } = input;
  if (confirmPassword !== newPassword) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'As senhas não coincidem',
      body: { error: 'As senhas não coincidem' },
    });
  }
  await apiClient.patchJson<void>('/api/me/password', {
    body: {
      currentPassword: input.currentPassword,
      newPassword,
      confirmPassword,
    },
  });
}

// ---------------------------------------------------------------------------
// Mock
// ---------------------------------------------------------------------------

let mockUser: AuthUser | null = null;

function initMockUser(fallback: AuthUser): AuthUser {
  if (!mockUser) mockUser = { ...fallback };
  return mockUser;
}

async function fetchMeMock(fallback?: AuthUser): Promise<ProfileUser> {
  if (!fallback) {
    throw new ApiError({
      kind: 'unauthorized',
      status: 401,
      message: 'Sessão ausente',
      body: { error: 'Sessão ausente (mock).' },
    });
  }
  return initMockUser(fallback);
}

async function updateProfileMock(
  input: UpdateProfileInput,
  fallback?: AuthUser,
): Promise<ProfileUser> {
  const current = fallback ? initMockUser(fallback) : mockUser;
  if (!current) {
    throw new ApiError({
      kind: 'unauthorized',
      status: 401,
      message: 'Sessão ausente',
      body: { error: 'Sessão ausente (mock).' },
    });
  }
  const name = input.name?.trim();
  if (name && name.length < 2) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Nome muito curto',
      body: { error: 'Informe um nome com pelo menos 2 caracteres.' },
    });
  }
  const nextImage =
    input.avatarPreset === undefined
      ? current.image ?? null
      : input.avatarPreset === null
        ? null
        : `/avatars/${input.avatarPreset}.svg`;
  const nextPhone = input.phone?.replace(/\D/g, '') || current.phone;
  const nextCpf = input.cpf?.replace(/\D/g, '') || current.cpf;
  mockUser = {
    ...current,
    ...(name ? { name } : {}),
    image: nextImage,
    ...(nextPhone ? { phone: nextPhone } : {}),
    ...(nextCpf ? { cpf: nextCpf } : {}),
  };
  return mockUser;
}

async function changePasswordMock(input: ChangePasswordInput): Promise<void> {
  if (input.currentPassword && input.currentPassword.length < 6) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Senha atual inválida',
      body: { error: 'Senha atual inválida (mock).' },
    });
  }
  if (input.newPassword.length < 6) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Nova senha muito curta',
      body: { error: 'A nova senha precisa ter pelo menos 6 caracteres.' },
    });
  }
  if (input.confirmPassword !== input.newPassword) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'As senhas não coincidem',
      body: { error: 'As senhas não coincidem' },
    });
  }
}

// ---------------------------------------------------------------------------
// Capabilities (qual endpoint temos disponível)
// ---------------------------------------------------------------------------

/**
 * Enquanto o backend não confirma `PATCH /api/me` e `PATCH /api/me/password`
 * (ver `docs/BLOQUEIOS-BACKEND.md`), assumimos: em mock tudo funciona; em real
 * consideramos ambos habilitados e deixamos a UI tratar erro `kind='not_found'`
 * para desligar os controles por execução.
 */
export const profileCapabilities: ProfileApiCapabilities = {
  canEditProfile: true,
  canChangePassword: true,
};

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export const profileApi = {
  fetchMe: (fallback?: AuthUser): Promise<ProfileUser> =>
    env.useMockAuth ? fetchMeMock(fallback) : fetchAuthenticatedUser(),
  updateProfile: (input: UpdateProfileInput, fallback?: AuthUser): Promise<ProfileUser> =>
    env.useMockAuth ? updateProfileMock(input, fallback) : updateProfileReal(input),
  changePassword: (input: ChangePasswordInput): Promise<void> =>
    env.useMockAuth ? changePasswordMock(input) : changePasswordReal(input),
};
