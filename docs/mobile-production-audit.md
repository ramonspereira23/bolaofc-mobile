# Auditoria Técnica — Bolão FC Mobile

Documento gerado como entrega das Fases 1–7 da auditoria de produção. Cobre
inventário do mobile, inventário da API, comparação com o web, investigação e
correção do bug dos escudos de times, gaps gerais, correções aplicadas e
checklist final de produção.

> Última revisão: após a introdução do componente `TeamLogo` (fetch SVG +
> `SvgXml` com cache) e atualização dos testes. Baseia-se nos repositórios:
>
> - `palpiteiros-mobile` (Expo / React Native — este repo)
> - `palpiteiros` (Next.js — web + API)

---

## 1. Resumo da análise

- **Integração**: o mobile consome a mesma API REST (`/api/…`) do web.
  Autenticação é feita por rotas dedicadas `/api/mobile/auth/*` com `Bearer` em
  seguida; refresh é delegado ao `AuthContext` via handler global no cliente
  HTTP.
- **Endpoints**: 30 endpoints únicos são consumidos pelo mobile (detalhados
  abaixo). Apenas `meus-palpites` e `rodada/matrix` passam o `homeTeam`/`awayTeam`
  por `toMobileTeamPayload` no backend. Home (`/api/home/stats`) e
  `fixtures/current-round` retornam `logoUrl` cru.
- **Bug dos escudos**: causa raiz identificada — o mobile usava `SvgUri` do
  `react-native-svg` para carregar SVG direto da rede; o componente falha em
  cenários mistos no Android (cleartext + redirect para `10.0.2.2`, SVGs do
  `cdn.api-futebol.com.br` passados via proxy) e não entrega `onError`
  consistente. A correção dropa o `SvgUri` em favor de `SvgXml` com o texto do
  SVG baixado pelo nosso próprio `fetch`, cacheado em memória. Web usa `<img>`,
  que suporta SVG nativo — paridade mantida sem alterar contrato da API.
- **Produção**: EAS já tem perfis `development`, `preview`, `production`,
  `apk-production` e `ipa-production` com `EXPO_PUBLIC_PALPITEIROS_API_BASE`
  correto por ambiente. Cleartext (Android) e ATS local (iOS) já configurados.
  Logs estão `__DEV__`-guarded.
- **Estabilidade**: cliente HTTP tem timeout (25 s), retry único em 401 com
  refresh, mapeamento padronizado para `ApiError` e Zod parcial. Testes
  unitários (64 testes / 12 suites) passam.

---

## 2. Endpoints consumidos pelo mobile

Autenticação: todos os endpoints abaixo (exceto login/register/refresh) enviam
`Authorization: Bearer <token>` quando há sessão. O cliente aplica `timeout =
25_000 ms` e mapeia falhas para `ApiError` (`network | timeout | unauthorized |
forbidden | not_found | client | server | unknown`).

### 2.1 Auth (`src/auth/mobileAuthApi.ts`)

| Método | Path | Entrada | Saída |
|---|---|---|---|
| POST | `/api/mobile/auth/login` | `SignInInput` | `AuthSession` |
| POST | `/api/mobile/auth/register` | `RegisterInput` | `AuthSession` |
| GET  | `/api/me` | — | `AuthSession['user']` |
| POST | `/api/mobile/auth/logout` | `{ refreshToken? }` | ignorado |
| POST | `/api/mobile/auth/refresh` | `{ refreshToken }` | `AuthSession` |

### 2.2 Home (`src/features/home/homeApi.ts`)

| Método | Path | Entrada | Saída |
|---|---|---|---|
| GET | `/api/home/stats` | `{ groupId, competitionId? }` | `HomeStats` (Zod) |

### 2.3 Palpites (`src/features/bets/betsApi.ts`)

| Método | Path | Entrada | Saída |
|---|---|---|---|
| GET  | `/api/meus-palpites` | `{ groupId, round? }` | `Round` normalizado |
| POST | `/api/meus-palpites` | `{ groupId, guesses }` | `{ success }` |
| GET  | `/api/rodada/matrix` | `{ groupId, round }` (sinônimos) | `RoundMatrix` |

### 2.4 Grupos (`src/features/groups/groupsApi.ts`)

| Método | Path | Notas |
|---|---|---|
| GET | `/api/groups` | lista enxuta |
| GET | `/api/groups/mine` | lista detalhada (ranking, próximos jogos) |
| POST | `/api/groups` | criação |
| POST | `/api/groups/join` | entrar por `inviteCode` |
| POST | `/api/groups/:groupId/join` | entrar por id |
| POST | `/api/groups/:groupId/leave` | sair |
| GET  | `/api/groups/:id` | detalhe |
| GET  | `/api/groups/slug/:slug` | detalhe por slug |
| GET  | `/api/groups/search` | busca pública |
| GET  | `/api/groups/invite/:code` | preview de convite |
| GET  | `/api/groups/:groupId/members` | lista membros |
| PATCH | `/api/groups/:groupId/members/:userId` | `{ status }` ou `{ role }` |
| DELETE | `/api/groups/:groupId/members/:userId` | remove membro |
| GET  | `/api/groups/:groupId/competitions` | competições vinculadas |
| PATCH | `/api/groups/:groupId/competitions` | `{ competitionIds }` |
| POST | `/api/groups/:groupId/invite-code` | regenerar código |

### 2.5 Ranking (`src/features/ranking/rankingApi.ts`)

| Método | Path | Entrada | Saída |
|---|---|---|---|
| GET | `/api/leaderboard` | `{ groupId }` | `Leaderboard` |

### 2.6 Perfil (`src/features/profile/profileApi.ts`)

| Método | Path | Entrada | Saída |
|---|---|---|---|
| GET   | `/api/me` | — | `ProfileUser` (`= AuthUser`, consumido via `src/auth/meApi.ts`) |
| PATCH | `/api/me` | `{ name }` | `ProfileUser` |
| PATCH | `/api/me/password` | `{ currentPassword, newPassword, confirmPassword }` | `void` |

### 2.7 Outros

| Método | Path | Feature | Observações |
|---|---|---|---|
| POST | `/api/mobile/devices` | push | 404 → `skipped: true` (endpoint opcional) |
| GET  | `/api/me/pending-retroactive` | retroactive | resumo |
| GET  | `/api/groups/:groupId/retroactive-guesses/pending` | retroactive | lista |
| POST | `/api/groups/:groupId/retroactive-guesses/respond` | retroactive | aceitar/recusar |
| GET  | `/api/competitions` | competitions | **não usado em UI atual** |
| GET  | `/api/competitions/match-counts` | competitions | **não usado em UI atual** |
| GET  | `/api/planos` | plans | **não usado em UI atual** |

---

## 3. Inventário da API (`palpiteiros`)

Rotas relevantes para o mobile (com foco em time/escudo):

| Rota | `toMobileTeamPayload`? | Shape do time |
|---|---|---|
| `src/app/api/meus-palpites/route.ts` | **Sim** | `{ id, name, shortName, logoUrl, logoPngUrl? }` |
| `src/app/api/rodada/matrix/route.ts` | **Sim** | idem |
| `src/app/api/home/stats/route.ts` | Não | `{ name, shortName, logoUrl (cru) }` |
| `src/app/api/fixtures/current-round/route.ts` | Não | `{ id, name, shortName, logoUrl (cru) }` |

Helpers:

- `src/lib/team-logo-fallback.ts` — `resolveLogo(team, fallback)` devolve o
  `logoUrl` do time ou um fallback de outra competição com mesmo
  `apiTeamId`.
- `src/lib/mobile-team-payload.ts` — normaliza para URL absoluta; quando o
  host é `cdn.api-futebol.com.br`, reescreve para
  `{origin}/api/public/team-logo?src=<URL CDN>`; quando o pathname acaba em
  `.svg`, expõe `logoPngUrl` tentando a mesma path com `.png`.
- `src/app/api/public/team-logo/route.ts` — proxy público (sem auth de
  usuário) que aceita apenas host `cdn.api-futebol.com.br` e content-types
  `image/png|webp|svg+xml`.

---

## 4. Comparação Web × Mobile (escudos)

| Dimensão | Web | Mobile (antes) | Mobile (agora) |
|---|---|---|---|
| Componente | `TeamLogo` (`<img src>`) | `TeamBadge` → `<SvgUri>`/`<Image>` | `TeamBadge` → `TeamLogo` (fetch+SvgXml/Image) |
| SVG | Nativo no `<img>` | `SvgUri` frágil no Android | `fetch` → `SvgXml` com cache |
| URL | Direta (relativa ou absoluta) | `resolvePublicAssetUrl` aplicado | Mesmo, centralizado no TeamLogo |
| Proxy CDN | Apenas em `meus-palpites`/`matrix` | Idem | Idem |
| Auth | Não (browser) | Removido `Authorization` para `/api/public/team-logo` | Mesmo comportamento |
| Rewrite loopback | N/A | `127.0.0.1`/`localhost` → `10.0.2.2` em Android dev | Mesmo |

---

## 5. Investigação do bug dos escudos

### Sintoma
Escudos aparecem no web mas não no APK/dev build Android; iOS às vezes sim,
às vezes não. Mesmo após hard rebuild os escudos continuavam não
renderizando.

### Hipóteses descartadas
1. **Campo errado na resposta** — `pickTeamLogoRaw` já cobre `logoUrl`,
   `logo`, `image`, `badge`, `crest`, `shield`, `escudo`, `teamLogo`, variantes
   em objetos aninhados e `data:` URIs (ver `src/lib/url/pickTeamLogoRaw.ts`).
2. **URL relativa não resolvida** — `resolvePublicAssetUrl` concatena com
   `env.apiBase` quando necessário e reescreve `localhost`/`127.0.0.1` →
   `10.0.2.2` em Android dev.
3. **Cleartext** — `app.json` já declara `android.usesCleartextTraffic: true`
   e iOS `NSAllowsLocalNetworking: true`.
4. **Auth no proxy** — `apiImageSource` já trata a rota pública
   `/api/public/team-logo` **sem** `Authorization` (chave para o
   `SvgUri` funcionar).

### Causa raiz
`SvgUri` (do `react-native-svg`) **baixa o SVG internamente** usando um
caminho de `fetch` próprio do componente, sem permitir customizar headers,
tratamento de redirect, nem `content-type`. No Android com cleartext +
redirect interno do proxy, o componente falha silenciosamente sem disparar
`onError` em alguns casos, e em outros o parser rejeita SVGs que funcionam
perfeitamente no browser. O fluxo de fallback (para `Image`) não ajuda
porque `<Image />` do RN **não** renderiza SVG.

O web, em contraste, usa `<img src>` — e browsers renderizam SVG nativamente.

### Correção aplicada (Fase 5)

1. **Componente único `TeamLogo`** (`src/components/ui/TeamLogo.tsx`):
   - Usa `fetch` (mesma stack do app, que já honra cleartext e redirect do
     Android) para baixar o texto do SVG.
   - Valida `content-type` / presença da tag `<svg>`.
   - Renderiza com `SvgXml` (mais estável que `SvgUri`).
   - Fallback automático para `<Image />` quando não for SVG.
   - Fallback final para iniciais do time se tudo falhar.
   - Loga falhas em `__DEV__` apenas, com contexto (`logoUrl`, `resolvedUrl`,
     `uri`, `error`).
2. **Cache em memória** (`src/lib/url/svgTextCache.ts`):
   - `Map<url, Promise<string>>` com deduplicação natural de chamadas
     simultâneas e invalidação em erro.
3. **Detecção de SVG unificada** (`src/lib/url/teamLogoKind.ts`):
   - Considera `.svg` no pathname, no `?src=` (proxy) e `data:image/svg+xml`.
4. **`TeamBadge` agora é wrapper fino** do `TeamLogo` — API pública preservada;
   todos os call-sites existentes (`MatchCard`, `round.tsx`) continuam
   funcionando sem alteração.

### Testes adicionados

- `src/lib/url/__tests__/teamLogoKind.test.ts` — 6 casos (URL plana, proxy,
  data URI, PNG, proxy-non-SVG, vazio).
- `src/lib/url/__tests__/svgTextCache.test.ts` — 5 casos (happy path,
  content-type genérico, 404, body não-SVG, dedup concorrente, retry após
  falha).
- Todos os 64 testes do projeto passam; `tsc --noEmit` limpo.

---

## 6. Gaps e bugs gerais encontrados

### Severidade: baixa / informativo
- **`GET /api/me` duplicado** em `mobileAuthApi.fetchMeReal` e
  `profileApi.fetchMeReal`. Funcional, mas consolidar reduziria divergências.
- **Dead code**: `competitionsApi` e `plansApi` não são importados por nenhuma
  tela. Auditoria detalhada em § 17 — classificados como **stubs de roadmap**
  (mantidos, não são candidatos a remoção imediata).
- **`/api/rodada/matrix`** envia chaves duplicadas (`group`/`groupId`,
  `round`/`roundNumber`/`rodada`). Funciona, mas polui logs de servidor.
- **Ranking por rodada** — `useLeaderboard(scope='round')` retorna
  `notAvailable` sem chamar a API. Esperado; só mencionar no backlog.
- **Logout sem telemetria** — `signOutReal` engole erros não-network; a UI
  limpa a sessão localmente de qualquer forma. OK para fluxo, mas
  `captureException` seria útil em produção.

### Severidade: média (convém endereçar antes/pouco depois do lançamento)
- **Retry exponencial** — hoje só há retry em 401 (via refresh). Não há
  retry/backoff para 5xx ou `network`. Pull-to-refresh do usuário cobre
  razoavelmente, mas considerar backoff em telas críticas (home/bets).
- **Error reporting em produção** — `src/lib/errorReporting/index.ts` é
  stub. Se o app entrar em loja, recomenda-se plugar Sentry ou equivalente
  (Expo tem `@sentry/react-native`).
- **Avatar do perfil** — `ProfileHero` usa `uri` cru; se a API começar a
  proteger a rota de avatar, passar por `apiImageSource` como os escudos.
- **Home não exibe `TeamBadge`** — os dados normalizados do backend incluem
  escudos em `currentRound.topMatches`, mas a UI não renderiza. Se/quando
  essa featurete for exposta, usar `TeamLogo` diretamente.

### Severidade: alta (já corrigidos nesta sessão)
- **Bug dos escudos** — ver Seção 5 (correção aplicada).

---

## 7. Configuração de produção

### Variáveis de ambiente (`eas.json`)
| Perfil | `EXPO_PUBLIC_PALPITEIROS_API_BASE` | Distribuição |
|---|---|---|
| development | `http://127.0.0.1:3010` | internal + devClient |
| preview | `https://staging.palpiteiros.app` | internal |
| production | `https://palpiteiros-six.vercel.app` | store |
| apk-production | herda de `production` | internal (APK) |
| ipa-production | herda de `production` | internal (IPA) |

### Plataformas
- **Android**: `usesCleartextTraffic: true` (justificado só para dev ergon;
  em produção a URL é HTTPS, não há tráfego em claro). Permissão `INTERNET`.
  Edge-to-edge ativado. `versionCode: 3`, `package: com.exemplo.palpiteiros`.
- **iOS**: `NSAllowsLocalNetworking: true` (local apenas). `ITSAppUsesNonExemptEncryption:
  false` — OK para `usesNonExemptEncryption` FAQ.
- **Plugins**: `expo-secure-store`, `expo-router`, `expo-font`, `expo-updates`.
- **Updates**: `runtimeVersion.policy: "appVersion"` — novas versões exigem
  build nativo; updates OTA só corrigem JS da mesma `version`. Ideal.

### Logs
Todos os `console.warn` remanescentes estão sob `__DEV__` ou sob
`env.isDev` (`client.ts`, `betsApi.ts`, `TeamLogo.tsx`, `analytics`,
`errorReporting`). Nenhum log ruidoso em build de produção.

### Qualidade
- `tsc --noEmit`: limpo.
- Jest: 17 suites / 109 testes, todos verdes (pós-consolidação `/api/me`, 2026-04-24).
- ESLint: 0 erros (20 warnings cosméticos, sem bloqueio).

---

## 8. Correções aplicadas nesta auditoria

| Arquivo | O que mudou |
|---|---|
| `src/lib/url/svgTextCache.ts` | **Novo** — cache em memória para texto de SVG com dedup e invalidação em erro. |
| `src/lib/url/teamLogoKind.ts` | **Novo** — heurística unificada `isSvgLogoUrl` cobrindo extensão, proxy `?src=` e `data:`. |
| `src/lib/url/__tests__/teamLogoKind.test.ts` | **Novo** — testes (6 casos). |
| `src/lib/url/__tests__/svgTextCache.test.ts` | **Novo** — testes (5 casos). |
| `src/components/ui/TeamLogo.tsx` | **Novo** — componente único, 3 estágios (SVG fetch → Image → iniciais). |
| `src/features/bets/components/TeamBadge.tsx` | Substituída a implementação frágil (`SvgUri`/`Image` com branches) por um wrapper fino de `TeamLogo`. API pública preservada. |

Nenhum contrato de API foi alterado; nenhum visual foi refatorado.

---

## 9. Checklist final de produção

- [x] Base URL de produção configurada no perfil `production` / `apk-production`
      / `ipa-production` (`https://palpiteiros-six.vercel.app`).
- [x] Cleartext / ATS ajustados só para dev (local); produção via HTTPS.
- [x] `expo-secure-store` armazena sessão; `inMemoryAccessToken` populado
      após hydrate.
- [x] Cliente HTTP com timeout (25 s) e mapeamento `ApiError` padronizado.
- [x] Retry em 401 via refresh (1 tentativa, dedup em voo).
- [x] Logs dev-only; nenhum `console.*` vazando em produção.
- [x] Escudos dos times renderizando no mobile com paridade ao web
      (`TeamLogo` + fetch SVG + `SvgXml`); `SvgUri` 100% removido do código.
- [x] Testes unitários (67) verdes, `tsc --noEmit` limpo, `eslint` sem erros.
- [x] `runtimeVersion.policy: appVersion` para updates OTA seguros.
- [x] Checklist manual de smoke test APK/IPA definido (ver seção 12.3).
- [ ] **(recomendado)** Plugar `@sentry/react-native` em `errorReporting`.
- [ ] **(recomendado)** Retry/backoff em endpoints críticos quando
      `kind === 'network' | 'server'`.
- [ ] **(recomendado)** Consolidar `GET /api/me` em um único módulo.

---

## 10. Pendências / backlog recomendado

1. **Ranking por rodada** (`useLeaderboard(scope='round')`) — definir endpoint
   e wirar UI.
2. ~~**Home `highlights`** — a API já entrega, a UI não usa.~~ ✅ Entregue na
   Fase 16 (`HomeHighlights`, ver seção 16).
3. **Retry/backoff** para `network`/`server` em `client.ts`.
4. **Observability**: Sentry (mobile) + API correlativa por `request-id`.
5. **Dead code / APIs futuras**: `competitionsApi`/`plansApi` — ver § 17.
   Ambos ficam como stubs de roadmap até a UI correspondente entrar.
6. **Push real** (`/api/mobile/devices`) no backend — hoje o mobile já trata
   404 como opcional; quando o endpoint existir, registrar token é
   automático.

---

## 11. Arquitetura (referência rápida)

```text
[screens / app/**]
      │
      ▼
[hooks] (useHomeStats, useRound, useRoundMatrix, useMyGroups, …)
      │
      ▼
[*Api.ts]  — transforma payloads (normalização defensiva)
      │
      ▼
[src/lib/api/client.ts]  — fetch + timeout + Zod + ApiError + refresh
      │
      ▼
[src/auth/secureTokenStorage.ts]  — session no SecureStore
```

Para escudos:

```text
homeTeam / awayTeam
  │  (pickTeamLogoRaw)
  ▼
logoUrl (string)
  │  (resolvePublicAssetUrl: absoluta + rewrite 10.0.2.2 em Android dev)
  ▼
resolvedUrl
  │  (apiImageSource: headers para same-origin EXCETO /api/public/team-logo)
  ▼
imageSource { uri, headers? }
  │
  ├── isSvgLogoUrl → true  → fetchSvgText  → SvgXml
  └── isSvgLogoUrl → false →                  <Image>
                 (falha em qualquer etapa) → iniciais do time
```

---

## 12. Smoke Test de Produção

> Revisão QA final executada em **2026-04-24**. Esta seção consolida a
> auditoria de "pronto-para-build" e define o checklist manual que **deve**
> ser executado sobre o APK/IPA gerado pelos perfis `apk-production` e
> `ipa-production` antes de liberar para loja ou TestFlight.

### 12.1 Resumo da revisão de produção

| Item | Status | Observação |
|---|---|---|
| `eas.json` — perfil `production` | OK | `EXPO_PUBLIC_PALPITEIROS_API_BASE = https://palpiteiros-six.vercel.app`, `autoIncrement: true`, `channel: production`, `buildType: app-bundle`. |
| `eas.json` — perfil `apk-production` | OK | `extends: production` + `buildType: apk`, distribuição `internal`. |
| `eas.json` — perfil `ipa-production` | OK | `extends: production` + `simulator: false`, distribuição `internal`. |
| `eas.json` — perfil `preview` | OK | HTTPS (`https://staging.palpiteiros.app`), distribuição `internal`. |
| `eas.json` — perfil `development` | OK | `http://127.0.0.1:3010` **apenas** em dev (loopback → `10.0.2.2` via `src/lib/env.ts`). |
| `app.json` / `app.config.js` | OK | `version: 1.0.0`, `runtimeVersion.policy: appVersion`, bundleId `com.exemplo.palpiteiros`, `versionCode: 3`, scheme `bolaofc`/`palpiteiros`, Associated Domains `applinks:bolaofc.app`, intentFilter `https://bolaofc.app/g/`. |
| HTTPS em produção | OK | Base URL de produção é HTTPS. `usesCleartextTraffic: true` (Android) e `NSAllowsLocalNetworking: true` (iOS) servem **só para dev local**; produção **não** emite tráfego em claro. |
| `expo-secure-store` (sessão) | OK | Access token em memória + refresh seguro no SecureStore. |
| Logs em produção | OK | Todos os `console.*` são `__DEV__`-guarded. |
| TeamLogo / TeamBadge | OK | `TeamBadge` é wrapper de `TeamLogo`; `SvgUri` **não** é mais referenciado. Fallback triplo: SVG via `SvgXml` → `<Image>` → iniciais. |
| Loading / Empty / Error | OK | Verificado em Home, Palpites, Ranking, Grupos (lista + detalhe), Perfil, Round Matrix e Retroativos (ver 12.2). |
| Typecheck | OK | `npm run typecheck` sem erros. |
| Unit tests | OK | `npm test` → 12 suites / 67 testes. |
| Lint | OK | `npm run lint` → 0 erros, 7 warnings cosméticos (import/order e array-type). |

**Conclusão:** o app está **pronto para build de produção** (`eas build --profile apk-production` / `--profile ipa-production`). Recomendações opcionais seguem abertas (Sentry, backoff, consolidar `/api/me`) mas não bloqueiam o build.

### 12.2 Cobertura de estados por tela

| Tela | Loading | Empty | Error | Notas |
|---|---|---|---|---|
| Login (`app/(auth)/login.tsx`) | `ActivityIndicator` no CTA | — | Mensagem inline (`styles.error`) | Logo remoto com fallback bundled. |
| Home (`app/(app)/index.tsx`) | `SummaryStats loading` + skeleton do KPI | Card "sem grupo ativo" + CTA grupos | Estado `statsError` inline + pull-to-refresh | Banner `mockDataBanner` quando `useMockAuth`. |
| Grupos — lista (`groups/index.tsx`) | Skeleton avatar + linhas | `emptyOrb` + CTAs de criar/entrar | Ícone `cloud-offline-outline` + botão retry | Pull-to-refresh, debouncing de busca (300 ms). |
| Grupos — detalhe (`groups/[id].tsx`) | `ActivityIndicator` central | Mensagem "sem membros ainda" | `state.error` com texto + botão voltar | Modo `isAdmin` com pending/promote/remove. |
| Palpites (`bets.tsx`) | Skeletons x3 | `emptyOrb` + CTA grupos (sem grupo); filtro vazio tem ícone + texto | `errorBox` + retry | Toast de save, haptics em sucesso/erro, offline-friendly. |
| Round Matrix (`round.tsx`) | `Skeleton` 140/240 | — (sem matriz) | `errorCard` com retry | Matriz fixa 2 colunas + scroll horizontal. |
| Ranking (`ranking.tsx`) | 8 skeletons | `EmptyLeaderboard` (orb + CTA palpitar) | `errorWrapFlex` + retry | `RoundNotAvailable` para aba "Rodada". |
| Perfil (`profile/index.tsx`) | `ProfileKpis loading` | Skeleton → "—" | — (somente home stats; tela nunca falha "hard") | PlanCard só se `plan !== 'pro'`; Logout com confirm. |
| Retroativos (`retroactive.tsx`) | Existente | Existente | Existente | Banner na Home quando `totalPending > 0`. |
| Convite (`invite/[code].tsx`) | Existente | — | Mensagem + volta | Persiste code pendente se deslogado (`pendingInviteStorage`). |

### 12.3 Checklist manual de smoke test no APK/IPA de produção

Execute em **ao menos 1 Android** (APK do perfil `apk-production`) e **1 iOS** (IPA do perfil `ipa-production`, via TestFlight ou `ad-hoc`). Antes de cada bloco, se possível rode limpando cache do app/TestFlight.

#### A. Boot & sessão
- [ ] Instalar o APK / IPA em dispositivo físico.
- [ ] Abrir o app "frio"; fontes Poppins carregam sem flash branco prolongado.
- [ ] Tela de **onboarding** aparece na primeira abertura; **não** aparece na segunda.
- [ ] Status bar clara sobre fundo escuro; sem overlap com notch/ilha dinâmica.
- [ ] Após login, a sessão persiste: matar o app e reabrir deve ir direto para a Home.

#### B. Login / Registro / Logout
- [ ] Login com credenciais válidas (não-admin) → chega na Home.
- [ ] Login com senha errada → mensagem **"Credenciais inválidas"** (ou equivalente do backend), sem crash.
- [ ] Registro com CPF inválido → bloqueia com mensagem, não envia request.
- [ ] Registro completo com e-mail/CPF inéditos → chega na Home logado.
- [ ] Perfil → **Sair** → aparece confirm (iOS/Android nativos) → cai para Login.
- [ ] Logout → tentar pull-to-refresh na Home anterior (via back nativo) não deve ser possível (já redirecionou).

#### C. Deep link / Associated Domains
- [ ] Acessar `https://bolaofc.app/g/<code>` com o app instalado abre a rota `/invite/<code>` (Universal Link iOS / App Link Android).
- [ ] Abrir o deep link **deslogado**: app armazena `pendingInviteCode`, redireciona para login; após login, abre o modal de convite automaticamente.
- [ ] Aceitar o convite → cai no grupo correto; código é limpo.

#### D. Grupos
- [ ] Lista carrega com pull-to-refresh funcionando.
- [ ] **Criar grupo** (se plano PRO): nome + descrição → aparece no topo da lista como ativo; sheet fecha.
- [ ] **Criar grupo** (plano Free): CTA mostra paywall (`paywallSoon` alert), não tenta criar.
- [ ] **Entrar por código**: digitar 4+ chars mostra preview; botão só habilita com preview válido; erro mostra mensagem.
- [ ] **Buscar grupos**: debounce 300 ms; solicitar entrada muda status para "pending".
- [ ] **Detalhe do grupo**: abas (Resumo / Membros / Convite) renderizam sem piscar.
- [ ] **Copiar código** coloca no clipboard; **Compartilhar** abre sheet nativa.
- [ ] **Sair do grupo** pede confirmação; após sair, volta para a lista e remove o ativo.
- [ ] **Admin**: aprovar/rejeitar pendentes; promover/remover membro (se houver volume).

#### E. Home (após ter grupo ativo)
- [ ] Saudação usa o nome do usuário.
- [ ] `SeasonHeroCard` mostra nome do grupo, membros e rodadas.
- [ ] `SummaryStats` exibe posição, pontos, aproveitamento; `FormChip` com seta/UP/DOWN/flat coerente.
- [ ] `NextRoundCard` mostra rodada e countdown; toca → leva para Palpites.
- [ ] Banner de retroativos aparece **só** quando `totalPending > 0`; toca → tela de retroativos.
- [ ] `ProBanner` aparece só para `plan !== 'pro'`; toca → leva para perfil/plano.
- [ ] Pull-to-refresh atualiza tudo (stats + groups + retro).

#### F. Palpites
- [ ] Hero strip verde mostra grupo ativo; `ActiveGroupSwitcher` troca o grupo sem crash.
- [ ] `RoundBar` navega rodadas anteriores/posteriores.
- [ ] `TabSwitcher` "Todas / Faltando / Minhas" filtra corretamente; badge em "Faltando" bate com a contagem real.
- [ ] `MarketCountdownCard` exibe o tempo até o primeiro jogo abrir/fechar.
- [ ] **Escudos dos times** renderizam (SVG **e** PNG/WebP); em nenhum caso aparece iniciais de forma permanente (fallback só se URL quebrada de fato).
- [ ] Digitar placar em uma partida: botão "Salvar" habilita; salvar mostra toast verde e haptic de sucesso.
- [ ] Placar inválido (ex.: 100) é truncado em 2 dígitos.
- [ ] Partida fechada (`locked`) não aceita edição e mostra ícone de cadeado.
- [ ] Tocar em "Ver matriz da rodada" abre a tela `round.tsx` com grupo/round corretos.

#### G. Round Matrix
- [ ] Coluna fixa à esquerda mostra escudos + sigla dos times.
- [ ] Coluna rolável mostra palpites de cada participante.
- [ ] Célula do usuário atual sempre visível; demais participantes ficam com cadeado quando `othersGuessesConcealed`.
- [ ] Navegação entre rodadas mantém o grupo ativo.
- [ ] Pull-to-refresh recarrega a matriz.

#### H. Ranking
- [ ] Aba **Geral**: pódio (top 3) + tabela; "você" aparece destacado se estiver na lista.
- [ ] Aba **Rodada**: mostra placeholder "Em breve" sem disparar request (evita ruído em log do backend).
- [ ] Pull-to-refresh atualiza a tabela.
- [ ] Erro simulado (avião): aparece `errorWrapFlex` com botão retry.

#### I. Perfil
- [ ] Hero mostra nome, e-mail e chip `PRO` apenas se `plan === 'pro'`.
- [ ] `ProfileKpis` exibe grupos/bets/accuracy (ou "—" enquanto carrega).
- [ ] Menu: **Histórico**, **Conquistas** (soon), **Ajustes**, **Plano**, **Sair**.
- [ ] Em **Ajustes**: editar nome, alterar senha, abrir Privacidade/Termos (WebView interno ou `Linking`).
- [ ] Em **Plano**: link para upgrade/gerenciamento.

#### J. Estados adversos
- [ ] **Modo avião**: reabrir o app → nenhuma tela crasha; Home mostra erros amigáveis; pull-to-refresh sem conexão mostra erro e mantém dados cacheados.
- [ ] **Token expirado** (backoffice invalida): próxima request faz refresh automático; se o refresh falhar, app redireciona para Login sem loops.
- [ ] **Backend 5xx simulado**: telas mostram mensagens de erro (não JSON cru) e botão de retry.
- [ ] **Grande latência (5–10 s)**: skeletons aparecem e são substituídos pelos dados sem "flicker" indevido.

#### K. Performance / UX
- [ ] Scroll das listas longas (Palpites com 10+ jogos, Ranking com 30+ entradas) é fluido em Android mid-range.
- [ ] Transições de rota (Home ↔ Palpites ↔ Ranking ↔ Perfil) não mostram flash branco.
- [ ] Ícones e textos Poppins renderizam desde o primeiro frame após splash.
- [ ] Teclado abre/fecha sem deslocar conteúdo crítico (score pads em Palpites).

#### L. Acessibilidade (spot-check)
- [ ] VoiceOver/TalkBack anuncia `TabSwitcher`, `TeamBadge` (nome do time), botões primários.
- [ ] Placeholders de input têm contraste adequado em temas claros/escuros do sistema.
- [ ] Alvos de toque ≥ 44×44 em CTAs principais (botões de Home, Grupos, Sair).

### 12.4 Como reproduzir um build de produção para o smoke test

```bash
# APK interno (distribuição local / Firebase / APK direto)
npm run eas:build:production:apk

# IPA interno para TestFlight/ad-hoc
npm run eas:build:production:ipa

# App Bundle (Play Store) + IPA (App Store)
npm run eas:build:production:android
npm run eas:build:production:ios
```

Após o build:

1. Baixar o artefato do EAS.
2. Instalar em dispositivo físico (Android: `adb install`; iOS: TestFlight ou Xcode → Devices).
3. Executar o checklist da seção 12.3 de ponta a ponta.
4. Registrar qualquer falha em `docs/QA-INTEGRACAO-LOCAL.md` antes de submeter à loja.

---

## 13. Observabilidade / Sentry

Após a revisão QA, o módulo `src/lib/errorReporting` deixou de ser um stub e
passou a expor uma integração real com o Sentry React Native. O objetivo é
capturar crashes e falhas importantes em produção sem vazar dados sensíveis
nem quebrar o build (EAS / release APK/IPA).

### 13.1 Stack

- SDK: `@sentry/react-native ~7.2.0` (instalado via `npx expo install`).
- Plugin Expo: registrado em `app.json` (`plugins: [..., "@sentry/react-native"]`)
  para que o EAS Build rode o pós-install do SDK e configure Metro/symbolication.
- Inicialização: chamada síncrona a `initErrorReporting()` em `app/_layout.tsx`
  antes do primeiro render; o componente raiz é envolvido por `Sentry.wrap` via
  o utilitário `wrapRootComponent`.
- Degradação graciosa: quando `EXPO_PUBLIC_SENTRY_DSN` está vazio, o SDK
  permanece inativo. Em DEV caímos em `console.error/warn`; em release o
  reporter é no-op — **nenhum bundle de produção é obrigado a ter DSN**.

### 13.2 API pública (`src/lib/errorReporting/index.ts`)

| Função | Quando usar |
| --- | --- |
| `captureException(err, ctx?)` | Exceções que não são do fluxo “esperado”. `ctx` vira `extra` (sempre scrubbed). |
| `captureMessage(msg, ctx?)` | Sinal importante sem erro (ex.: resposta inesperada, fallback acionado). |
| `setErrorReportingUser(user \| null)` | Associa o usuário atual ao escopo. Chamado em `app/_layout.tsx` quando a sessão muda. |
| `clearErrorReportingUser()` | Atalho semântico para logout — usado em `AuthContext.signOut`. |
| `initErrorReporting()` | Inicializa o SDK. Idempotente. Invocado uma vez no arquivo raiz. |
| `wrapRootComponent(RootLayout)` | `Sentry.wrap` oficial para capturar erros não tratados de render. |

### 13.3 Tags e contexto padrão

Todo evento enviado ao Sentry já vai com:

- `app: bolao-fc-mobile`
- `platform: ios | android | web` (via `Platform.OS`)
- `environment: <EXPO_PUBLIC_SENTRY_ENVIRONMENT>` (padrão: `development` em
  DEV, `production` em bundle release)

`sendDefaultPii` é `false` — não enviamos IP do dispositivo nem headers
automáticos. O usuário só aparece quando chamamos `setErrorReportingUser`.

### 13.4 Scrub de dados sensíveis

`beforeSend` aplica um scrub recursivo em cada evento:

- Headers HTTP: `Authorization`, `Cookie`, `X-Auth*`, `X-API-Key` viram
  `[redacted]` antes do envio (mesmo que o Sentry já tenha defaults).
- Qualquer chave de `extra`/`context`/`breadcrumb.data` cujo nome case com
  `/token|password|secret|authorization|cookie|refresh/i` é mascarada.
- Cookies brutos em `request.cookies` viram `[redacted]`.
- Se o próprio scrubber falhar, o evento é descartado (`return null`) — o
  reporter nunca pode vazar dados sensíveis por acidente.

Essas regras são cobertas por `src/lib/errorReporting/__tests__/scrub.test.ts`
no modo “backend desabilitado” (o SDK é mockado em `jest.setup.js`).

### 13.5 Pontos de captura

| Local | Tipo | Observação |
| --- | --- | --- |
| `ErrorBoundary.componentDidCatch` | `captureException` | Falhas inesperadas de render. Já usava `captureException`, agora vai ao Sentry. |
| `apiClient` (5xx) | `captureException` | Só reportamos status ≥ 500 — 4xx esperados (401/403/404) ficam de fora. |
| `apiClient` (resposta inválida) | `captureException` | JSON malformado / Zod schema quebrado (contrato). |
| `AuthContext.signOut` | `captureException` | Erro ao chamar `/api/mobile/auth/logout` (idempotente; sessão local é limpa mesmo assim). |
| `features/notifications/{hooks,pushApi}.ts` | `captureException` | Pré-existente; agora propaga ao Sentry. |

Falhas de rede, timeout e 4xx não são enviadas como exceção para evitar
ruído — o usuário já recebe feedback visual nas telas (toasts / states).

### 13.6 Variáveis de ambiente

Documentadas em `.env.example`:

- `EXPO_PUBLIC_SENTRY_DSN` — DSN pública do projeto. Ausente → SDK inativo.
- `EXPO_PUBLIC_SENTRY_ENVIRONMENT` — rótulo (`development` | `preview` |
  `production`, etc.). Padrão: baseado em `__DEV__`.
- `EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` — 0..1 (padrão `0`, sem tracing).
- `SENTRY_AUTH_TOKEN` — **secret EAS**, usado só pelo build para upload de
  source maps. Não é `EXPO_PUBLIC_*`; nunca entra no bundle.

### 13.7 Operacional / EAS

- As três `EXPO_PUBLIC_SENTRY_*` já podem ser adicionadas aos profiles
  `production` / `apk-production` / `ipa-production` em `eas.json` (ou no
  dashboard do EAS) quando a DSN real estiver pronta.
- `SENTRY_AUTH_TOKEN` deve ser criado como **EAS Secret** (scope: Organization
  Auth Token do Sentry) para habilitar upload automático de source maps
  durante o build (`npx sentry-expo-upload-sourcemaps` também é opção para
  `eas update`, conforme fase 09).
- Enquanto a DSN não é provisionada, basta não definir `EXPO_PUBLIC_SENTRY_DSN`:
  o app continua funcionando normalmente em release, sem crashes vinculados
  ao SDK. Nenhum token sensível é exposto no bundle.

### 13.8 Verificação manual

Para validar localmente com uma DSN de teste:

1. Defina `EXPO_PUBLIC_SENTRY_DSN=...` em `.env` e reinicie o Expo com
   `npm run start -- --clear`.
2. Faça login e force uma exceção (ex.: botão temporário chamando
   `captureException(new Error('Sentry smoke'))`).
3. Confirme no dashboard do Sentry que o evento aparece com as tags
   `app=bolao-fc-mobile`, `platform=<os>`, `environment=<valor>` e
   **sem** headers/tokens.

---

## 14. Retry/backoff implementado

Após a integração Sentry, o cliente HTTP (`src/lib/api/client.ts`) ganhou
retry/backoff automático para falhas transitórias. O objetivo é reduzir
toasts de “Falha de conexão” em redes móveis instáveis sem risco de
duplicar ações sensíveis (envio de palpite, criação de grupo, saída de
grupo).

### 14.1 Política

| Método | Retry automático? | Observação |
| --- | --- | --- |
| `GET` | **Sim**, até 2 retries | Default seguro: GETs são idempotentes. |
| `POST` / `PATCH` / `PUT` / `DELETE` | **Não** | Repetir pode duplicar efeito colateral (palpite, grupo, logout). |

Tentativa extra só é feita quando o erro é **transitório**:

- `kind === 'network'` (falha de rede antes da resposta)
- `kind === 'timeout'` (abort por timeout do cliente, 25 s)
- `status === 502 | 503 | 504` (gateway/serviço temporariamente indisponível)

Erros 4xx (400/401/403/404), 500 “puro” ou `kind: 'unknown'` (JSON/Zod
inválido) **não** são retentados — são sinais de bug real do cliente ou
do servidor e precisam bubblar até a UI/Sentry imediatamente.

### 14.2 Backoff

- **Tentativa 1**: execução normal.
- **Tentativa 2 (retry #1)**: aguarda **500 ms**.
- **Tentativa 3 (retry #2)**: aguarda **1500 ms**.

Delays exportados como `DEFAULT_RETRY_DELAYS_MS` em `src/lib/api`. Limite
absoluto de 2 retries adicionais (constante `MAX_RETRY_ATTEMPTS` local).
Se o usuário cancelar (`options.signal.aborted`), o backoff é interrompido
e o erro original do API é propagado.

### 14.3 Opt-in / opt-out

A opção `retry` em `RequestOptions` controla cada chamada:

```ts
// Opt-out explícito: nunca retenta.
await apiClient.getJson('/api/home', { retry: false });

// Opt-in para POST (use só quando a operação é idempotente no backend,
// ex.: replay de webhook). Default POST continua sem retry.
await apiClient.postJson('/api/webhooks/replay', {
  body: { id },
  retry: true,
});

// Configuração custom: 1 retry com delay de 100 ms.
await apiClient.getJson('/api/ranking', {
  retry: { attempts: 1, delaysMs: [100] },
});
```

Campos de `RetryConfig`:

- `attempts` — tentativas adicionais (clamp em `[0, 2]`). `0` desliga.
- `delaysMs` — backoff por retry. Se houver menos entradas que retries,
  o último valor é reutilizado (ex.: `[250]` → 250 ms em cada retry).

### 14.4 Interações com retry existente

- O **retry de refresh em 401** foi preservado tal qual estava: quando
  uma chamada recebe 401 e há `refreshToken`, o cliente atualiza o token
  e reenvia uma vez. Essa lógica é interna ao `singleAttempt` e é
  ortogonal ao retry de rede/5xx (que vive no orquestrador externo).
- O **report ao Sentry** (`reportImportantApiError`) foi movido para
  depois da última tentativa: se um 503 resolve no retry, nenhum evento
  é enviado; se todas as tentativas falham, apenas o erro **final** é
  reportado (evita ruído de falhas transitórias resolvidas sozinhas).

### 14.5 Testes

`src/lib/api/__tests__/retry.test.ts` cobre 14 cenários com fake timers
(`jest.useFakeTimers` + `advanceTimersByTimeAsync`):

- GET retenta em 503/504/502 e em erro de rede (backoff 500 / 1500 ms).
- GET **não** retenta em 400, 404, 500 puro nem em resposta com schema
  inválido (contrato quebrado).
- `retry: false` e `retry: { attempts: 0 }` são opt-out absolutos.
- POST / PATCH / DELETE **não** retentam por padrão, mesmo em 503 ou em
  falha de rede.
- `retry: true` em POST faz opt-in com defaults.
- `retry: { attempts, delaysMs }` custom é respeitado.
- `attempts > 2` é truncado para `MAX_RETRY_ATTEMPTS = 2`.
- Erro final preserva `ApiError` com `kind`, `status` e `method` corretos
  (contrato da API inalterado).

Totais pós-feature: **16 suites / 107 testes verdes**. Lint e `tsc
--noEmit` continuam limpos.

---

## 15. Consolidação de `GET /api/me`

O mesmo endpoint `/api/me` era chamado em duas camadas separadas:

- `src/auth/mobileAuthApi.ts` → `fetchMeReal()` (hoje apenas exposto via
  `mobileAuthApi.fetchMe`; usado como reserva para rehidratar sessão).
- `src/features/profile/profileApi.ts` → `fetchMeReal()` (usado por
  `profileApi.fetchMe` e como fallback interno de `updateProfileReal`
  quando o backend responde `{ success: true }` em vez do user atualizado).

Além de duplicar a URL literal, o duplo ponto de acesso dificultava
adicionar comportamento transversal (retry, logs, schema) — qualquer
mudança tinha que ser aplicada nos dois lugares.

### 15.1 Mudança

Criado **`src/auth/meApi.ts`** com uma única função:

```ts
export async function fetchAuthenticatedUser(): Promise<AuthUser> {
  return apiClient.getJson<AuthUser>('/api/me');
}
```

Ambos os callers reais foram reapontados para ela:

- `mobileAuthApi.fetchMe()` → delega a `fetchAuthenticatedUser()` no ramo real.
- `profileApi.fetchMe()` → delega a `fetchAuthenticatedUser()` no ramo real.
- `profileApi.updateProfileReal()` → usa `fetchAuthenticatedUser()` quando
  o PATCH responde sem `id` (refresh do user pela fonte única).

O tipo `ProfileUser` permanece como `type ProfileUser = AuthUser` em
`features/profile/types.ts` — é um alias semântico para a UI de Perfil,
sem divergência estrutural. A URL literal `'/api/me'` agora aparece
**apenas** em `src/auth/meApi.ts` e em `profileApi.ts` (métodos PATCH
que pertencem ao domínio de perfil).

### 15.2 Contrato preservado

- Endpoint: `GET /api/me` (inalterado).
- Payload: `AuthUser` (inalterado — `ProfileUser` continua sendo alias).
- Retorno em erro: `ApiError` padronizado (inalterado — todo o tráfego
  segue pelo `apiClient` com retry/backoff e reporting unificados).
- `AuthContext` continua funcionando (rehidratação de sessão passa pelo
  `mobileAuthApi.fetchMe`, que internamente usa a nova fonte única).
- Tela de Perfil e hooks (`useUpdateProfile`, `useChangePassword`)
  continuam funcionando (os métodos `profileApi.updateProfile` /
  `changePassword` mantêm a mesma assinatura).

### 15.3 Testes

Novo arquivo `src/auth/__tests__/meApi.test.ts` cobre:

- `fetchAuthenticatedUser` faz `GET /api/me` com `Accept: application/json`
  e devolve o payload tipado como `AuthUser`.
- Erros 401 se transformam em `ApiError(kind='unauthorized', status=401)`
  sem mascarar a causa (regra do briefing).

Totais pós-refactor: **17 suites / 109 testes verdes**. `tsc --noEmit`
e ESLint continuam limpos.

---

## 16. Highlights da Home

### 16.1 Contexto

O endpoint `GET /api/home/stats` já devolve, hoje, um objeto
`highlights` com **três** destaques sociais por grupo:

- `mito` → **Mito da rodada** (`{ name, image, points }`): melhor
  pontuação do grupo na rodada ativa.
- `zebra` → **Bola murcha** (`{ name, image, points }`): pior
  pontuação do grupo na rodada ativa.
- `partidaMaisAcertada` → **Partida zebra / mais acertada**
  (`{ homeName, awayName, result, pctAcerto }`): jogo que mais
  gente acertou na rodada, com o percentual.

Qualquer um dos três pode vir como `null` (ex.: rodada ainda não
encerrada, grupo novo sem histórico). Além disso, `highlights` como
um todo pode ser `null` quando o backend ainda não tem contexto
suficiente — o mobile precisa lidar com isso de forma graciosa.

### 16.2 Entrega

Novo componente `src/features/home/components/HomeHighlights.tsx`
integrado à Home Premium logo após o `NextRoundCard`:

- Recebe `highlights: HomeHighlights | null | undefined` direto de
  `useHomeStats().data.highlights` — **zero mudança de API** e
  **zero novo hook**.
- Cada card é renderizado **apenas** se o campo correspondente tiver
  dados válidos (nome não-vazio, pontos finitos para o jogador,
  `homeName`/`awayName`/`result`/`pctAcerto` preenchidos para a
  partida). Campos inválidos caem silenciosamente (nada de
  "undefined" na tela, nada de card fantasma).
- Cards "Mito" e "Bola murcha" aparecem lado-a-lado (duas colunas)
  quando ambos existem, para destacar o contraste social. Se só um
  dos dois estiver presente, ele vira linha cheia para melhor
  legibilidade.
- "Partida zebra" sempre ocupa linha cheia (texto mais longo com
  nomes dos dois times + percentual).
- Nomes dos times usam `nome × nome`, e o percentual é normalizado
  por `formatPercentForDisplay` (mesma utilitária do KPI de
  aproveitamento — aceita 0–1 ou 0–100 vindos do backend).
- Layout 100% responsivo: usa `flex: 1` + `minWidth: 0` nas colunas
  e `gap` do tema. `numberOfLines` limita nomes longos sem quebrar o
  card.

### 16.3 Empty state

Quando `highlights` é `null` **ou** quando os três campos internos
vierem nulos/inválidos, a UI renderiza um card de empty state
discreto com:

- Ícone `sparkles-outline`.
- Título `highlightsEmptyTitle` ("Sem destaques nesta rodada").
- Corpo `highlightsEmptyBody` explicando que os destaques aparecem
  assim que as partidas forem apuradas.

Isso preserva a hierarquia visual da Home (a seção não some, o usuário
entende o motivo).

### 16.4 "Melhor sequência" e "Maior subida"

O backend **ainda não entrega** esses dois cards — nenhum campo em
`/api/home/stats` mapeia para eles. Por política ("não inventar
dados falsos", "mostrar apenas cards com dados válidos"), o mobile
**não** renderiza nada no lugar. Quando a API passar a expor esses
destaques, basta adicionar novos blocos condicionais no
`HomeHighlights`, sem tocar em mais nada.

### 16.5 Design system e i18n

- Cores, raios, espaçamentos e tipografia vêm do DS único
  (`appDs`, `radius`, `spacing`, `AppText`, `SectionTitle`) — nenhuma
  cor hard-coded nova. Tints temáticos por card: **gold** (mito),
  **danger** (zebra), **secondary/roxo** (partida).
- Todas as strings moram em `src/i18n/pt-BR.ts`
  (`home.premium.highlights*`), alinhadas ao padrão das outras seções
  premium (`highlightsTitle`, `highlightsMitoEyebrow`,
  `highlightsZebraEyebrow`, `highlightsMatchEyebrow`,
  `highlightsPointsSingular`/`Plural`, `highlightsNoPoints`,
  `highlightsMatchResult`, `highlightsMatchAccuracyTemplate`,
  `highlightsEmptyTitle`, `highlightsEmptyBody`).

### 16.6 Impacto na Home existente

- `NextRoundCard`, `SummaryStats`, `SeasonHeroCard`, `ProBanner` e o
  `RefreshControl` seguem intocados. Nenhum hook novo, nenhuma
  chamada HTTP extra — o payload já chegava em `useHomeStats`.
- A seção só é renderizada quando há **grupo ativo** e a carga de
  `stats` não está em erro, evitando competir espaço com o banner de
  erro da Home.
- Durante o loading inicial (`loadingStats && !stats`) a seção fica
  oculta para não concorrer com o skeleton do resumo. Quando o
  backend responder com `highlights: null`, o empty state aparece.

### 16.7 Qualidade

- `tsc --noEmit` ✅.
- `npm run lint` ✅ (0 erros; warnings pré-existentes em outros
  arquivos não relacionados à mudança).
- `npm test` ✅ — **17 suites / 109 testes verdes** (nenhuma
  regressão).

---

## 17. Dead code / APIs futuras

### 17.1 Escopo

Auditoria dos dois módulos sinalizados como "sem consumidores" em
auditorias anteriores:

- `src/features/competitions/` (`competitionsApi`, `CompetitionOption`,
  `CompetitionMatchCountMap`).
- `src/features/plans/` (`plansApi`, `PlanOption`).

Metodologia: busca literal por `competitionsApi` / `plansApi` /
`features/competitions` / `features/plans` em **todo o repositório
mobile** (app, hooks, telas, testes, docs, scripts).

### 17.2 `competitionsApi`

**Contrato do módulo**

- `competitionsApi.list()` → `GET /api/competitions` → `CompetitionOption[]`.
- `competitionsApi.matchCounts(ids)` → `GET /api/competitions/match-counts?ids=...`
  → `CompetitionMatchCountMap` (`{ [competitionId]: number }`).
- Schema validado com `zod` e fallback mock ativo via
  `EXPO_PUBLIC_USE_MOCK_AUTH=true`.

**Consumidores no mobile**

- Nenhum. Importado apenas pelo próprio `index.ts` da feature.
- Não há tela, hook ou teste consumindo o módulo.

**Uso adjacente no código**

- O conceito de `competitionId` **já circula** como query param em:
  - `useHomeStats({ competitionId })` (`src/features/home/homeApi.ts`).
  - `rankingApi` (`src/features/ranking/rankingApi.ts`).
  - `betsApi` (`src/features/bets/betsApi.ts`).
  - `groupsApi.getGroupCompetitions` / `updateGroupCompetitions`
    (que **também não têm consumidores** hoje — relacionados ao
    mesmo backlog).
- Ou seja, o backend já aceita escopar por competição em várias
  rotas, mas **não existe UI** que ofereça essa escolha para o
  usuário. Os filtros são sempre vazios/`null`.

**Sinais de feature planejada**

- `docs/prompts/PRODUCT-STRATEGY-COMERCIAL.md` — Fase 5 ("Escala e
  Diferenciação") cita **multi-modalidades** (NBA, Libertadores,
  eSports) e a **Edição Copa do Mundo**. Ambas exigem:
  1. Listar competições disponíveis → `competitionsApi.list()`.
  2. Mostrar contagem de jogos por competição no picker →
     `competitionsApi.matchCounts(ids)`.
- `docs/prompts/premium/04-grupos-premium.md` menciona na Fase
  premium um chip de contexto `Brasileirão 2026`, que no futuro
  vira um **seletor** quando houver > 1 competição por grupo.

**Classificação**

- **Dead code técnico:** sim (nenhum consumidor atual).
- **Dead code estratégico:** **não**. É stub de roadmap direto da
  Fase 5 comercial (multi-modalidades) e do seletor de competição
  por grupo.
- **Ação imediata:** **manter** (sem mexer). Não há custo de
  manutenção relevante (um arquivo de ~60 linhas com schema `zod`).
- **Quando promover:** no primeiro prompt que entregar picker de
  competição — seja no `SeasonHeroCard`, na tela de Grupo
  (aba "Competições") ou na tela de Palpites ("Brasileirão 2026
  vs Copa 2026"). Sugestão de integração:
  - Hook: `useCompetitions()` → cache + `matchCounts` batch.
  - UI: `CompetitionPicker` reaproveitando `TabSwitcher` (DS
    premium) ou um `ActionSheet`.
  - Escopo mínimo: passar o `competitionId` escolhido para
    `useHomeStats`, `useRanking` e `useRound` (já aceitam o
    parâmetro — a tubulação está pronta, só falta UI).

### 17.3 `plansApi`

**Contrato do módulo**

- `plansApi.list()` → `GET /api/planos` → `PlanOption[]`
  (`{ id, name, displayName, tier, maxGroups, maxMembers }`).
- Mock devolve `free` (maxGroups=1, maxMembers=8) e `pro`
  (maxGroups=5, maxMembers=50) — **desatualizado** em relação ao
  badge atual de free (2 pessoas por grupo).

**Consumidores no mobile**

- Nenhum. Importado apenas pelo próprio `index.ts` da feature.
- Não há tela, hook ou teste consumindo o módulo.

**Uso adjacente no código**

- A Home tem `isPro = false` *hard-coded* em
  `app/(app)/index.tsx` e a UI já referencia o chip `PRO` em
  `SeasonHeroCard`, `ProBanner`, `groupsPremium.paywallSoon` etc.
  — ou seja, o conceito de plano **está na UI** como estado
  booleano, mas nenhuma chamada HTTP decide esse estado.
- `AuthUser` não carrega `plan` hoje; a decisão precisa vir de
  outro lugar (hoje, "sempre free").

**Sinais de feature planejada**

- `docs/BLOQUEIOS-BACKEND.md` § 11 é explícito: o contrato **final**
  de assinatura passará por **RevenueCat** + `GET /api/me/plan`
  (`{ plan, renewsAt, isTrial, features }`). Ou seja:
  - O endpoint `GET /api/planos` que `plansApi` usa hoje é, na
    melhor hipótese, **listagem de catálogo** (útil para uma tela
    de paywall que mostra comparativo Free / Pro / Premium).
  - O **plano do usuário logado** virá de `GET /api/me/plan` —
    endpoint diferente, ainda não mapeado no mobile.
- `docs/prompts/PRODUCT-STRATEGY-COMERCIAL.md` — Fase 4
  ("Monetização Forte") descreve:
  - Paywall contextual ao criar grupo.
  - Planos Free / Pro / Premium com RevenueCat.
  - Trial 7 dias.
  Qualquer uma dessas precisa de `plansApi` (ou sucessor) para o
  catálogo e de `GET /api/me/plan` para o estado do usuário.

**Classificação**

- **Dead code técnico:** sim.
- **Dead code estratégico:** **parcial**. O módulo atual aponta
  para um endpoint (`GET /api/planos`) que **pode virar só o
  catálogo** do paywall, enquanto o estado do usuário irá por
  outro endpoint (`GET /api/me/plan` — ainda não existe no
  mobile).
- **Ação imediata:** **manter**, mas **reavaliar o contrato**
  quando entrar o prompt de Paywall/Billing. Possivelmente o
  `plansApi` será reduzido a `list()` (catálogo) e um módulo novo
  `src/features/plans/mePlanApi.ts` cuidará do plano do usuário.
- **Quando promover:** no prompt da Fase 4 comercial (Paywall +
  RevenueCat). Caso a equipe opte por RevenueCat resolvendo o
  catálogo direto via `Offerings`, o `plansApi` pode ser
  **substituído** — por isso não deletamos agora (ainda não
  há decisão técnica tomada).

### 17.4 Outros achados relacionados (nesta mesma auditoria)

- `groupsApi.getGroupCompetitions` / `updateGroupCompetitions`
  também **não têm consumidores no mobile** hoje. Vinculados ao
  mesmo backlog de multi-competições — ficam mantidos pela mesma
  lógica do `competitionsApi`. Quando a UI de "competições do
  grupo" for criada, os dois módulos entram juntos.

### 17.5 Decisão

Nenhum arquivo é removido nesta auditoria, conforme regra "não
deletar sem confirmação". Classificação final:

| Módulo                | Consumidores | Candidato a remoção? | Status                                                                 |
| --------------------- | ------------ | -------------------- | ---------------------------------------------------------------------- |
| `competitionsApi`     | 0            | **Não**              | Stub de roadmap — Fase 5 comercial (multi-competição). Manter.         |
| `plansApi`            | 0            | **Não (rever)**      | Stub de roadmap — Fase 4 comercial (paywall). Rever contrato ao migrar para RevenueCat. |
| `getGroupCompetitions`| 0            | **Não**              | Mesmo backlog de `competitionsApi`.                                    |
| `updateGroupCompetitions` | 0        | **Não**              | Mesmo backlog de `competitionsApi`.                                    |

### 17.6 Próximos passos sugeridos (sem executar agora)

1. Ao abrir o prompt de **Paywall/Billing** (Fase 4 comercial),
   revisar `plansApi` contra a decisão de RevenueCat — decidir
   manter como catálogo, substituir por `Offerings` do SDK, ou
   criar `src/features/plans/mePlanApi.ts` para `GET /api/me/plan`.
2. Ao abrir o prompt de **Picker de competição** (Fase 5
   comercial), plugar `competitionsApi` em um `useCompetitions()`
   e passar o `competitionId` escolhido para os hooks que já
   aceitam o parâmetro (`useHomeStats`, `useRound`, `useRanking`).
3. Enquanto esses prompts não chegarem: **congelar** os módulos
   (sem features novas, sem deletar). Qualquer mudança em
   `plansApi`/`competitionsApi` deve vir junto da UI que os
   consome, para evitar drift de contrato.

---

Fim da auditoria.
