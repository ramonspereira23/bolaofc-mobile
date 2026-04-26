# Endpoints nao-admin da API (inventario completo)

Inventario consolidado de `palpiteiros/src/app/api/**/route.ts` com foco no que
deve ser integrado no mobile (excluindo funcoes administrativas).

## Fora de escopo mobile (admin/operacional)

- `/api/admin/**`
- `/api/cron/**`
- `/api/setup-admin/**`
- `/api/debug-login`

## Endpoints nao-admin por dominio

## Auth e sessao

- `GET,POST /api/auth/[...nextauth]`
- `POST /api/register`
- `GET /api/signout`
- `POST /api/mobile/auth/login`
- `POST /api/mobile/auth/register`
- `POST /api/mobile/auth/refresh`
- `POST /api/mobile/auth/logout`

## Conta e perfil

- `GET,PATCH /api/me`
- `POST,PATCH /api/me/password`
- `GET /api/me/pending-retroactive`
- `GET /api/planos`

## Home, rodada e competicoes

- `GET /api/home/stats`
- `GET /api/fixtures/current-round`
- `GET /api/rodada/matrix`
- `GET /api/competitions`
- `GET /api/competitions/match-counts`

## Palpites e ranking

- `GET,POST /api/meus-palpites`
- `GET /api/leaderboard`
- `GET /api/classificacao`

## Grupos (core)

- `GET,POST /api/groups`
- `GET /api/groups/mine`
- `GET /api/groups/search`
- `POST /api/groups/join`
- `GET /api/groups/invite/[code]`
- `GET /api/groups/slug/[slug]`
- `GET,PATCH,DELETE /api/groups/[groupId]`
- `POST /api/groups/[groupId]/join`
- `POST /api/groups/[groupId]/leave`

## Grupos (membros e configuracoes)

- `GET /api/groups/[groupId]/members`
- `PATCH /api/groups/[groupId]/members/[memberUserId]`
- `GET,PATCH /api/groups/[groupId]/competitions`
- `POST /api/groups/[groupId]/invite-code`

## Retroativos

- `GET /api/groups/[groupId]/retroactive-guesses/pending`
- `POST /api/groups/[groupId]/retroactive-guesses/proposals`
- `POST /api/groups/[groupId]/retroactive-guesses/respond`
- `GET /api/groups/[groupId]/retroactive-guesses/eligible-rounds`
- `GET /api/groups/[groupId]/retroactive-guesses/eligible-matches`

## Lacunas de contrato observadas

- `PATCH /api/me/password`: backend pode exigir `confirmPassword`; mobile deve alinhar payload.
- `PATCH /api/me`: backend pode retornar `{ success: true }`; mobile deve recarregar `GET /api/me`.
- `GET /api/meus-palpites`: payload usa `matchDate`/`matchTime`; mobile precisa mapear com cuidado.
- `POST /api/mobile/auth/logout`: contrato pode divergir entre body `refreshToken` e invalidacao por bearer.
