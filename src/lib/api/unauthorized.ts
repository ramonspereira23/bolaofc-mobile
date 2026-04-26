/**
 * Canal simples para reagir a respostas 401 do backend.
 *
 * Motivação: o `apiClient` não deve conhecer detalhes da autenticação (pra não
 * gerar ciclo com `AuthContext`), mas precisamos derrubar a sessão quando o
 * backend devolve 401. A camada de autenticação assina via
 * `onUnauthorized(handler)` e o cliente dispara `notifyUnauthorized()` sempre
 * que recebe status 401.
 */

export type UnauthorizedHandler = () => void | Promise<void>;

const handlers = new Set<UnauthorizedHandler>();
let isDispatching = false;

export function onUnauthorized(handler: UnauthorizedHandler): () => void {
  handlers.add(handler);
  return () => {
    handlers.delete(handler);
  };
}

export function notifyUnauthorized(): void {
  if (isDispatching) return;
  isDispatching = true;
  try {
    for (const handler of handlers) {
      try {
        void handler();
      } catch {
        // Handlers não devem lançar; ignoramos silenciosamente.
      }
    }
  } finally {
    isDispatching = false;
  }
}
