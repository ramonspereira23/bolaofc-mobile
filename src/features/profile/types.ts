import type { AuthUser } from '../../auth/types';

export interface UpdateProfileInput {
  /** Novo nome exibido nos rankings/palpites. Espaços são trimados. */
  name?: string;
  /**
   * Preset de avatar do backend (`/avatars/{id}.svg`).
   * `null` remove o personagem e volta para iniciais.
   */
  avatarPreset?: '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | null;
  /** Telefone celular com DDD (apenas dígitos, sem máscara). */
  phone?: string;
  /** CPF (apenas dígitos, sem máscara). Enviado somente se ainda não estiver cadastrado. */
  cpf?: string;
}

export interface ChangePasswordInput {
  /** Opcional quando o usuário ainda não tem senha cadastrada (login OAuth). */
  currentPassword?: string;
  newPassword: string;
  /**
   * Confirmação obrigatória — o backend valida que `newPassword === confirmPassword`
   * e devolve 400 "As senhas não coincidem" caso diferente.
   */
  confirmPassword: string;
}

export interface ProfileApiCapabilities {
  /** Backend expõe `PATCH /api/me` para editar perfil. */
  canEditProfile: boolean;
  /** Backend expõe `PATCH /api/me/password` para trocar senha. */
  canChangePassword: boolean;
}

export type ProfileUser = AuthUser;
