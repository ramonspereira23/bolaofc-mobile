# Bloqueios dependentes do backend `palpiteiros`

Itens que o app `palpiteiros-mobile` **precisa** que o repositório
`palpiteiros` (Next.js) entregue para sair do modo mock e funcionar em
produção. Enquanto estiverem pendentes, o mobile segue com mocks/flags para
não travar o desenvolvimento das fases seguintes.

> Atualize esta lista fase a fase. Cada item aponta o contrato desejado e o
> documento-fonte com os detalhes completos.

## 1. Endpoints mobile de autenticação (introduzido na fase 03)

**Status:** resolvido no ambiente local (Abr/2026). Backend agora expõe
`/api/mobile/auth/login`, `/register`, `/refresh`, `/logout` e `/api/me`
aceitando Bearer.

**O que precisamos**: rotas em `/api/mobile/auth/*` conforme o contrato
detalhado em [`BACKEND-AUTH-MOBILE.md`](./BACKEND-AUTH-MOBILE.md):

- `POST /api/mobile/auth/login` → `{ user, accessToken, refreshToken?, ...expirações }`
- `POST /api/mobile/auth/register` → mesmo shape do login (cadastro + login).
- `POST /api/mobile/auth/refresh` → troca refresh por novo par (rotação recomendada).
- `POST /api/mobile/auth/logout` → revoga refresh server-side (204).
- `GET /api/me` aceitando `Authorization: Bearer <accessToken>` (pode coexistir
  com o fluxo via cookie do web).

**Subset mínimo para desbloquear o MVP**: `login` + `/api/me` com Bearer. Refresh
e logout podem vir depois (no pior caso, o usuário reloga quando o access
expirar).

**Enquanto isso, no mobile**: a flag `EXPO_PUBLIC_USE_MOCK_AUTH=true` faz o
app usar o mock interno (`src/auth/mobileAuthApi.ts`). Em release o padrão é
`false`, então **antes de publicar** o backend precisa estar com o subset
mínimo pronto.

## 2. Contrato de erro padronizado (cliente HTTP — fase 02)

**Status:** parcial. O cliente HTTP do mobile aceita `{ error: string }` **e**
`{ error: { code, message } }`. Se a API hoje devolve outros formatos (ex.:
`{ message: "..." }`), avaliar padronizar no backend para melhorar mensagens
na UI sem ifs por endpoint.

## 3. Palpites por rodada (fase 06)

**Status:** resolvido no ambiente local (Abr/2026). O mobile passou a mapear o
payload real de `/api/meus-palpites` e salvar via `POST /api/meus-palpites`.

- `GET /api/meus-palpites?groupId=<id>&round=<n?>` → `Round` com:
  - `number`, `label`, `competitionName?`,
  - `matches[]`: `{ id, round, kickoffAt, home, away, finalScore?, market: { isOpen, closesAt? } }`,
  - `bets[]`: palpites do usuário já salvos na rodada.
    Se `round` ausente, backend devolve a rodada atual/a próxima em aberto.
- `POST /api/meus-palpites` com body
  `{ groupId, roundNumber, guesses: [{ matchId, homeScore, awayScore }] }`
  → retorna a rodada atualizada. Validações esperadas:
  - `homeScore`/`awayScore` inteiros ≥ 0.
  - 400 com `{ error }` se alguma partida já fechou (mercado).
  - 403 se o usuário não pertence ao grupo.
- **Garantir** `market.isOpen` + `market.closesAt` (ISO 8601) para cada
  partida — o mobile não confia no clock do cliente para autorizar envio.
- **Opcional**: `GET /api/me/bets` paginado para futuro histórico
  "Meus palpites" (fora do MVP).

## 4. Módulo de Grupos (fase 05)

**Status:** resolvido no ambiente local (Abr/2026). Backend e mobile já operam
com `GET/POST /api/groups`, `POST /api/groups/join` e `GET /api/groups/:id`.

- `GET /api/groups` → lista de grupos do usuário autenticado
  (`Group[]`: `{ id, name, description?, slug?, inviteCode?, membersCount?, isOwner?, createdAt? }`).
- `POST /api/groups` com body `{ name, description? }` → `Group` recém-criado.
  Validação server-side com Zod (alinhar a mensagem de erro em `{ error }`).
- `POST /api/groups/join` com body `{ code }` → `Group` em que o usuário entrou.
  Definir se o código é slug estável (`PALP-ABC123`) ou token efêmero e
  documentar.
- `GET /api/groups/:id` → detalhe do grupo (pode ser mais rico que a lista).
- **Opcional**: `POST /api/groups/:id/leave` para sair do grupo (MVP pode viver
  sem).
- Erros padronizados (`{ error: string | { code, message } }`) para validação
  ("nome já existe", "código inválido/expirado", "limite de grupos do plano").

## 5. Ranking / leaderboard (fase 07)

**Status:** resolvido no ambiente local (Abr/2026). Endpoint
`GET /api/leaderboard?groupId=<id>` protegido por Bearer/cookie e consumido em
modo real no mobile.

- `GET /api/leaderboard?groupId=<id>` → `Leaderboard`:
  - `{ groupId, groupName?, competitionId?, competitionName?, updatedAt?, entries: LeaderboardEntry[] }`.
  - `LeaderboardEntry`:
    `{ userId, name, points, position, betsCount?, exactHits?, isMe? }`.
- Ordenação já ordenada por `points desc` no servidor (mobile só renderiza).
- **Se o backend decidir outro path** (ex.: `/api/groups/:id/leaderboard`),
  ajuste `src/features/ranking/rankingApi.ts` e atualize este bloqueio.

## 6. Perfil do usuário — leitura e edição (fase 07)

**Status:** parcialmente resolvido no ambiente local (Abr/2026):
- `GET /api/me` real com Bearer funcionando;
- `PATCH /api/me/password` real funcionando;
- `PATCH /api/me` existe, mas retorna `{ success: true }` (mobile já trata com
  fallback para novo `GET /api/me`).

- `GET /api/me` com `Authorization: Bearer <accessToken>` → `AuthUser`
  (`{ id, name, email }`).
- `PATCH /api/me` com `{ name }` → `AuthUser` atualizado. Validações esperadas:
  - `name` string de 2 a 80 caracteres (trimado).
  - 409 com `{ error }` se o backend considerar o nome único.
- `PATCH /api/me/password` com `{ currentPassword, newPassword }` → 204.
  - 400 com `{ error }` se `currentPassword` não bate ou `newPassword` não
    passa na política (mínimo 6 caracteres no MVP mobile).
- **Se algum dos dois PATCHes não existir**, responder `404` ou `501` que o
  mobile trata degradando a UI (a tela já está preparada para mostrar só
  leitura + logout). Esse gap está sinalizado em
  `src/features/profile/profileApi.ts` via `profileCapabilities`.

## 7. 401 global → logout automático (fase 07)

**Status:** resolvido no ambiente local (Abr/2026). `apiClient` tenta refresh
uma única vez em 401 e, se falhar, dispara logout global sem loop.

## 8. Push notifications (Fase Comercial 1)

**Status:** pendente. Introduzido em Abr/2026 com a Fase 1 comercial.

**O que precisamos**:

- `POST /api/mobile/devices` com body
  `{ token: string, platform: 'ios'|'android'|'web', locale?: string, appVersion?: string }`
  → resposta 204 (idempotente por `userId + token`). Obs.: um mesmo user pode
  ter vários devices; o backend deve armazenar (userId, token) e permitir
  múltiplos.
- `DELETE /api/mobile/devices` com body `{ token: string }` → revoga o device
  no logout (opcional para MVP — podemos simplesmente deixar o token
  inválido no servidor de push).
- Triggers recomendados para envio:
  - Novo jogo com mercado aberto em grupo em que o usuário participa.
  - 30 minutos antes do fechamento do mercado se ainda não palpitou.
  - Nova rodada apurada (resumo + posição atualizada).
  - Alguém ultrapassou você no ranking.
  - Novo pedido de entrada no seu grupo (admin).
- Push provider sugerido: **Expo Push** (mais simples) ou FCM/APNs direto.

**Enquanto isso, no mobile**: `src/features/notifications` expõe wrapper com
stub — o opt-in UI já dispara analytics, mas não envia nada ao backend
(`registerPushToken` retorna `{ skipped: true }` quando o endpoint não
existe ou em mock auth).

## 9. Preview de convite + Open Graph para deep link (Fase Comercial 1)

**Status:** parcial. `GET /api/groups/invite/:code` já existe para preview
interno. Falta suporte a link público com OG.

**O que precisamos**:

- `GET /g/:code` (landing page pública que serve HTML com meta tags OG) para
  que links compartilhados no WhatsApp/X renderizem card rico (nome do
  grupo + membros + botão "Abrir no app").
- Universal Links (iOS) e App Links (Android) para `bolaofc.app/g/*`
  apontando para o mobile via `associatedDomains` (iOS) e
  `assetlinks.json` (Android).
- Backend deve servir `https://bolaofc.app/.well-known/apple-app-site-association`
  e `https://bolaofc.app/.well-known/assetlinks.json` com os bundle IDs
  finais (trocar `com.exemplo.palpiteiros` por domínio definitivo antes).

**Enquanto isso, no mobile**: deep link `bolaofc://invite/:code` funciona
via `scheme`; universal link só depois do arquivo `.well-known/*` ser
publicado.

## 10. Gamificação (Fase Comercial 2)

**Status:** não iniciado. Apenas stub de roadmap.

Mínimo necessário para Fase 2:

- `GET /api/me/streak` → `{ currentStreak, longestStreak, lastActiveDate }`
  (baseado em "rodadas consecutivas com palpites enviados dentro do prazo").
- `GET /api/me/achievements` → lista de conquistas desbloqueadas
  (`{ slug, unlockedAt }`). Conquistas recomendadas: primeiro_palpite,
  primeira_cravada (3 placares exatos numa rodada), win_streak_3,
  grupo_criado, convidou_primeiro_amigo.
- `GET /api/me/level` → `{ xp, level, nextLevelXp }`. XP por: palpite
  salvo (+10), palpite retroativo aceito (+5), placar exato (+25), vitória
  no ranking da rodada (+50).

## 11. Plano/assinatura (Fase Comercial 4)

**Status:** só stub de plano no mobile (`plansApi` devolve Free/Pro mock).

Para ir a produção com billing:

- Integrar **RevenueCat** (obriga IAP nas lojas pra manter compliance de
  Apple/Google). Ver docs em <https://revenuecat.com/docs>.
- `GET /api/me/plan` → `{ plan: 'free'|'pro'|'premium', renewsAt?, isTrial, features: string[] }`
  (backend recebe webhook da RevenueCat e atualiza o perfil do usuário).
- `POST /api/me/plan/cancel` → marca cancelamento (RevenueCat cuida da grace
  period).
- Webhook backend ← RevenueCat: `POST /api/webhooks/revenuecat` processando
  `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION`, `BILLING_ISSUE`.

---

Quando um item for entregue pelo backend, marque aqui com a data + PR no
repositório `palpiteiros` e, no mesmo commit do mobile que passa a usar o
endpoint real, remova o bloqueio desta lista.
