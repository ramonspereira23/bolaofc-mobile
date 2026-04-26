import { getAccessTokenSync } from '../../auth/secureTokenStorage';

/**
 * Cabeçalhos de autenticação injetados automaticamente em toda requisição
 * do `apiClient`. O token é lido de um cache **em memória** populado pelo
 * `AuthProvider` após hidratar a sessão do SecureStore — assim, manter os
 * métodos do cliente síncronos (sem `await` para ler storage).
 */
export function getAuthHeaders(): Record<string, string> {
  const token = getAccessTokenSync();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}
