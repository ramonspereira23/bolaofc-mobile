# QA Integracao Local (Backend + Mobile)

Data: 2026-04-23  
Ambiente: backend local `http://127.0.0.1:3010` e mobile configurado para
Android emulator com `EXPO_PUBLIC_PALPITEIROS_API_BASE=http://10.0.2.2:3010` e
`EXPO_PUBLIC_USE_MOCK_AUTH=false`.

## Cenarios validados

- Autenticacao mobile real:
  - `POST /api/mobile/auth/register` retorna `accessToken` + `refreshToken`.
  - `POST /api/mobile/auth/login` retorna payload de sessao.
  - `GET /api/me` com Bearer valido retorna 200.
  - `POST /api/mobile/auth/refresh` renova sessao com sucesso.
  - `POST /api/mobile/auth/logout` invalida sessao.
- Autorizacao:
  - `GET /api/me` com token invalido retorna `401` JSON.
  - `GET /api/groups` com token invalido retorna `401` JSON.
  - apos logout, token anterior retorna `401`.
- Dominio principal:
  - `GET /api/groups` em sessao valida retorna lista.
  - `GET /api/meus-palpites` em sessao valida retorna rodada real.
  - `GET /api/leaderboard` requer autenticacao e `groupId`.
- Mobile:
  - `typecheck`, `lint` e `test` do `palpiteiros-mobile` verdes.
  - fluxo real sem fallback silencioso para mock quando flag `false`.
  - `apiClient` com retry unico via refresh em 401 (sem loop).

## Pendencias / riscos residuais

- Backend `npm run build` falha por migracao antiga (`P3009`), nao relacionada
  a esta integracao.
- `PATCH /api/me` retorna `{ success: true }` em vez de `ProfileUser`; o mobile
  esta resiliente (faz `GET /api/me` depois do patch).

## Plano de correcao dos pendentes

1. Resolver estado da migracao falha no banco local para liberar `next build`.
2. Opcional: ajustar `PATCH /api/me` para retornar o usuario atualizado e
   simplificar o fluxo no mobile.
