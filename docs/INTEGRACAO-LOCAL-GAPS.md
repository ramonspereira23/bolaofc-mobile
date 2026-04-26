# Integracao Local - Gaps Mobile x Backend

## Escopo analisado

- Mobile (`palpiteiros-mobile`): endpoints chamados por `mobileAuthApi`, `groupsApi`, `betsApi`, `rankingApi` e `profileApi`.
- Backend (`palpiteiros`): rotas em `src/app/api/**`.

## Endpoints esperados pelo mobile

- `POST /api/mobile/auth/login`
- `POST /api/mobile/auth/register`
- `POST /api/mobile/auth/logout`
- `GET /api/me`
- `PATCH /api/me`
- `PATCH /api/me/password`
- `GET /api/groups`
- `POST /api/groups`
- `POST /api/groups/join`
- `GET /api/groups/:id`
- `GET /api/meus-palpites`
- `POST /api/meus-palpites`
- `GET /api/leaderboard?groupId=...`

## Matriz de compatibilidade

- `POST /api/mobile/auth/login` -> agora existe no backend -> **OK**
- `POST /api/mobile/auth/register` -> agora existe no backend -> **OK**
- `POST /api/mobile/auth/logout` -> agora existe no backend (idempotente) -> **OK**
- `GET /api/me` com Bearer -> `authz` agora suporta Bearer + cookie -> **OK**
- `PATCH /api/me` -> existe, mas retorna `{ success: true }` (nao `ProfileUser`) -> **AJUSTE MOBILE**
- `PATCH /api/me/password` -> backend aceitava `POST`; agora aceita `PATCH` tambem -> **OK**
- `GET /api/groups` -> backend tinha so `POST`; agora exposto list mine -> **OK**
- `POST /api/groups` -> existe -> **OK**
- `POST /api/groups/join` -> endpoint adicionado por codigo de convite -> **OK**
- `GET /api/groups/:id` -> existe -> **OK**
- `GET /api/meus-palpites` -> existe -> **OK**
- `POST /api/meus-palpites` -> existe -> **OK**
- `GET /api/leaderboard?groupId=...` -> existe -> **OK**

## Plano faseado de fechamento

1. Fase 01 (backend auth): criar login/register/logout mobile + suporte Bearer em rotas autenticadas.
2. Fase 02-04 (backend dominio): confirmar shape final de grupos, palpites, ranking e perfil.
3. Fase 05 (mobile): remover mock no fluxo principal e adaptar consumo para contratos reais.
4. Fase 06 (sessao): padronizar 401, logout forcado e refresh quando disponivel.
5. Fase 07 (QA): validar fluxo ponta a ponta no Android emulator (`10.0.2.2:3010`).
