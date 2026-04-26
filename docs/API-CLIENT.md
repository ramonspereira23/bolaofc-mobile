# Cliente HTTP do `palpiteiros-mobile`

Todo acesso ao backend **Palpiteiros** (Next.js) passa por um cliente único em
`src/lib/api`. Não use `fetch` cru em tela/hook/serviço — centralizar garante
base URL, timeout, cabeçalhos de autenticação e erro padronizado.

## Onde fica

```
src/lib/api/
  client.ts        # apiClient.getJson / postJson / patchJson / putJson / deleteJson
  errors.ts        # ApiError, isApiError, getApiErrorMessage
  auth-headers.ts  # getAuthHeaders() — stub; preenchido na fase 03
  index.ts         # barril (importe sempre por aqui)
```

## Como importar

```ts
import { apiClient, isApiError, getApiErrorMessage } from './lib/api';
// ou, em arquivos mais profundos, use o caminho relativo até `src/lib/api`.
```

> Um alias tipo `@/lib/api` será introduzido quando o projeto tiver navegação
> (fase 04) e um plugin babel de module-resolver. Até lá, usar caminhos
> relativos mantém o build limpo, sem configuração extra.

## Exemplos

### GET simples

```ts
const groups = await apiClient.getJson<Group[]>('/api/groups');
```

### POST com corpo JSON

```ts
const group = await apiClient.postJson<Group>('/api/groups', {
  body: { name: 'Meu grupo' },
});
```

### Query string

```ts
const bets = await apiClient.getJson<Bet[]>('/api/me/bets', {
  query: { page: 1, groupId },
});
```

### Timeout customizado + cancelamento

```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 3_000);

try {
  const data = await apiClient.getJson<Status>('/api/health', {
    timeoutMs: 5_000,
    signal: controller.signal,
  });
} catch (err) {
  if (isApiError(err) && err.kind === 'timeout') {
    // mostrar mensagem "Servidor demorou a responder"
  }
}
```

### Validação de resposta com Zod (opcional)

```ts
import { z } from 'zod';

const GroupSchema = z.object({ id: z.string(), name: z.string() });

const group = await apiClient.getJson('/api/groups/abc', { schema: GroupSchema });
// ^ `group` é tipado como { id: string; name: string }.
```

## Tratamento de erro

Qualquer falha (rede, timeout, 4xx, 5xx, JSON inválido) resulta em **`ApiError`**.

```ts
import { isApiError, getApiErrorMessage } from './lib/api';

try {
  await apiClient.postJson('/api/groups', { body });
} catch (err) {
  if (isApiError(err)) {
    switch (err.kind) {
      case 'unauthorized':
        // logout e ir para tela de login
        break;
      case 'network':
      case 'timeout':
        // oferecer "tentar novamente"
        break;
      default:
        alert(getApiErrorMessage(err));
    }
  } else {
    throw err;
  }
}
```

Categorias disponíveis em `err.kind`:
`network`, `timeout`, `unauthorized`, `forbidden`, `not_found`, `client`,
`server`, `unknown`.

## Autenticação

`getAuthHeaders()` hoje devolve `{}`. Na **fase 03** passa a ler o token
armazenado em `expo-secure-store` e devolver
`{ Authorization: 'Bearer <token>' }` automaticamente — sem mudar nada nas
telas que já usam o `apiClient`.

## Testes

Há um teste unitário mínimo em `src/lib/api/__tests__/client.test.ts` (200, 401,
serialização de body). Rode com:

```bash
npm test
```

A fase 08 amplia a cobertura (E2E, cenários de rede, etc.).
