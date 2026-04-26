# Contrato de autenticação mobile — backend `palpiteiros`

Este documento descreve o contrato HTTP mobile para o backend `palpiteiros`.
Status atual da implementacao local:

- implementado: `POST /api/mobile/auth/login`
- implementado: `POST /api/mobile/auth/register`
- implementado: `POST /api/mobile/auth/refresh`
- implementado: `POST /api/mobile/auth/logout` (idempotente)
- implementado: `GET /api/me` com Bearer

> Hoje o backend usa **NextAuth** com sessão em cookie HTTP-only (pensada para o
> web). Esse modelo não funciona bem em um cliente nativo: apps Expo/React Native
> não compartilham o cookie jar do navegador do usuário e os cookies de sessão
> do NextAuth não são acessíveis para injeção em `fetch` sem gambiarra. Para o
> mobile, o padrão correto é **Bearer token** (access + refresh), emitido após
> autenticação válida.

---

## 1. Base

- **Base URL** configurada em `EXPO_PUBLIC_PALPITEIROS_API_BASE`.
- Todas as requisições autenticadas levam `Authorization: Bearer <accessToken>`.
- Respostas de erro seguem o **contrato de erro padrão** já usado na API:
  JSON com chave `error` — pode ser string (`{ "error": "senha inválida" }`) ou
  objeto (`{ "error": { "code": "invalid_credentials", "message": "..." } }`).
  O cliente mobile já trata os dois formatos (ver `docs/API-CLIENT.md`).

## 2. Endpoints desejados

### 2.1 `POST /api/mobile/auth/login`

Autentica com e-mail + senha e devolve tokens.

**Request**

```http
POST /api/mobile/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "••••••••"
}
```

**Response 200**

```json
{
  "user": {
    "id": "clx123...",
    "name": "Nome do Usuário",
    "email": "user@example.com"
  },
  "accessToken": "<jwt>",
  "refreshToken": "<opaque-or-jwt>",
  "accessTokenExpiresAt": "2026-04-22T14:00:00.000Z",
  "refreshTokenExpiresAt": "2026-05-22T14:00:00.000Z"
}
```

**Erros**

- `400` — validação de payload (`{ "error": { "code": "invalid_payload", "message": "..." } }`).
- `401` — credenciais inválidas (`{ "error": "credenciais inválidas" }`).
- `429` — rate limit (opcional, mas recomendado).

### 2.2 `POST /api/mobile/auth/register`

Cadastro + login automático (mesma resposta do `/login`).

**Request**

```json
{ "name": "Fulano", "email": "fulano@example.com", "password": "••••••••" }
```

**Response 201** — idêntica à do login.

**Erros**

- `409` — e-mail já cadastrado (`{ "error": "e-mail já cadastrado" }`).
- `400` — validação.

### 2.3 `POST /api/mobile/auth/refresh`

Troca o `refreshToken` por um novo par de tokens.

**Request**

```json
{ "refreshToken": "<opaque>" }
```

**Response 200** — mesma forma do login (sem exigir retornar `user` de novo,
mas é ok fazer). Pode rotacionar o refresh (recomendado: rotação com revogação
do antigo).

**Erros**

- `401` — refresh inválido/expirado/revogado → cliente faz logout.

### 2.4 `POST /api/mobile/auth/logout`

Revoga server-side o refresh atual.

**Request**

```json
{ "refreshToken": "<opaque>" }
```

**Response 204** — sem corpo. Tolerar chamadas idempotentes (se token já
estiver revogado, responder 204 mesmo assim).

### 2.5 `GET /api/me`

Usado para **validar** a sessão ao abrir o app e preencher o estado inicial.
Deve aceitar o `Authorization: Bearer`.

**Response 200**

```json
{ "id": "clx123...", "name": "Nome", "email": "user@example.com" }
```

**Erros**

- `401` — token inválido/expirado → cliente tenta refresh; se falhar, logout.

### 2.6 `POST /api/mobile/auth/forgot-password` (opcional para MVP)

Dispara e-mail com link de redefinição (ou retorna instruções claras).

### 2.7 `PUT /api/me/password` (MVP)

Troca a senha do usuário autenticado (exige senha atual).

---

## 3. Regras para os tokens

- **accessToken**: JWT assinado HS256/RS256 com expiração curta (ex.: **15 min**)
  e `sub = userId`. Não precisa ser descoberto pelo cliente (usamos como opaco).
- **refreshToken**: opaco (armazenado no banco) ou JWT de longa duração
  (ex.: **30 dias**) com revogação. Rotação a cada uso é fortemente recomendada.
- Ambos são **armazenados no cliente em `expo-secure-store`** (Keychain no iOS,
  Keystore no Android). Nunca em `AsyncStorage` plain.
- O cliente **não** guarda senha; apenas os tokens.
- Respostas **nunca** devem incluir a senha ou hash.

## 4. Coexistência com NextAuth (web)

A ideia é **conviver**, não substituir:

- O fluxo web continua usando cookie/NextAuth como hoje.
- As rotas `/api/mobile/auth/*` são **separadas** e aceitam/retornam JSON com
  Bearer. Elas podem reusar as mesmas funções de verificação de credenciais já
  existentes no `palpiteiros` (ex.: `verifyUserPassword`, `createUser`).
- `/api/me` pode aceitar **tanto** cookie (web) **quanto** Bearer (mobile). Se a
  equipe preferir, mantemos uma rota dedicada `/api/mobile/me`.

## 5. Segurança

- HTTPS obrigatório em produção (TLS do domínio do backend).
- CORS: as rotas `/api/mobile/*` não precisam liberar `Origin` específico
  (clientes nativos geralmente não enviam `Origin`). Se liberar, manter
  restrito.
- Rate limit por IP + por e-mail no `/login` (pelo menos 5 tentativas/min).
- Logs **sem** tokens e **sem** senha. `refreshToken` deve ter hash ao ser
  persistido no banco (como se fosse senha).
- Validar `email` e `password` com schema rigoroso (ex.: Zod no servidor).

## 6. Contrato mínimo para desbloquear o MVP mobile

Se o backend quiser entregar **o menor recorte possível**, basta:

1. `POST /api/mobile/auth/login` (email+senha → accessToken + user).
2. `GET /api/me` aceitando `Authorization: Bearer`.
3. **Opcional, mas altamente recomendado**: `POST /api/mobile/auth/logout` e
   `POST /api/mobile/auth/refresh` para sessão longa.

Com apenas (1) + (2) dá para lançar o app — o usuário precisará fazer login
toda vez que o accessToken expirar, o que é aceitável num MVP, mas ruim em
produção. Por isso refresh é o próximo item da lista.

## 7. Até o backend entregar

Enquanto esses endpoints não existem:

- O app mobile roda com **mock de autenticação** controlado pela flag
  `EXPO_PUBLIC_USE_MOCK_AUTH=true` (ver `src/auth/mobileAuthApi.ts`).
- Qualquer combinação `email` + `password` com pelo menos 6 caracteres "loga"
  um usuário fake e o estado persiste em `expo-secure-store` igual ao fluxo real.
- Isso permite desenvolver fases 04–07 (navegação, grupos, palpites, ranking)
  sem depender do backend — trocar a flag para `false` usa os endpoints reais
  assim que estiverem prontos.
