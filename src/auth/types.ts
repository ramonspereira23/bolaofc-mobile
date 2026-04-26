/** Representação mínima do usuário logado usada em toda a UI. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** URL da foto (mesmo campo `image` do Prisma / web). Opcional até o backend enviar. */
  image?: string | null;
  /** Telefone celular com DDD (apenas dígitos). Opcional — pode não vir do backend. */
  phone?: string | null;
  /** CPF (apenas dígitos). Opcional — pode não vir do backend em sessões antigas. */
  cpf?: string | null;
  /** CPF já mascarado pelo backend — ex: "***.***661-54". */
  cpfMasked?: string | null;
  /** `true` quando o usuário já tem CPF cadastrado. */
  hasCpf?: boolean;
  /** `false` quando o backend não permite alterar o CPF. */
  cpfEditable?: boolean;
}

/**
 * Payload de sessão persistido em SecureStore. Os campos opcionais aparecem
 * quando o backend devolve refresh/expirações; no modo mock nós sintetizamos.
 */
export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
  /** ISO 8601 string com o instante de expiração do accessToken, se conhecido. */
  accessTokenExpiresAt?: string;
  /** ISO 8601 string com o instante de expiração do refreshToken. */
  refreshTokenExpiresAt?: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  cpf: string;
  phone: string;
}

export interface ForgotPasswordInput {
  email: string;
  cpf: string;
  phone: string;
  newPassword: string;
  confirmPassword: string;
}
