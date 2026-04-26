# QA - Paridade Mobile x Web (Não-Admin)

Documento de verificação final das fases 00 a 09 do plano
`docs/prompts/README-ORQUESTRACAO-CURSOR-NAO-ADMIN.md`.

## Escopo

Paridade entre as funcionalidades acessíveis ao usuário comum na web e o
aplicativo mobile (`palpiteiros-mobile`). **Fora do escopo**: rotas
administrativas (`/api/admin`), `cron`, `debug-login` e `setup-admin`.

## Backend - autenticação unificada (Fase 01)

Endpoints migrados para `requireAuthenticatedUser` (aceitando sessão NextAuth
e Bearer token mobile):

- `GET /api/home/stats`
- `GET /api/groups`, `GET /api/groups/mine`, `GET /api/groups/slug/[slug]`
- `GET /api/groups/search`, `POST /api/groups/[id]/join`,
  `POST /api/groups/[id]/leave`
- `GET /api/competitions`, `GET /api/competitions/match-counts`
- `GET /api/rodada/matrix`
- `GET /api/me`, `PATCH /api/me`, `PUT /api/me/password`
- `GET /api/me/pending-retroactive`
- `GET /api/leaderboard`
- `GET /api/meus-palpites`, `POST /api/meus-palpites`

## Mobile - telas integradas

| Fase | Tela mobile | Endpoint(s) consumidos | Status |
|------|-------------|-------------------------|--------|
| 02 | `app/(app)/index.tsx` (Home) | `GET /api/home/stats`, `GET /api/me/pending-retroactive`, `GET /api/groups` | OK |
| 03 | `app/(app)/groups/index.tsx` | `GET /api/groups`, `POST /api/groups`, `POST /api/groups/join`, `GET /api/groups/invite/[code]`, `POST /api/groups/[id]/leave`, `GET /api/groups/search`, `POST /api/groups/[id]/join` | OK |
| 04 | `app/(app)/groups/[id].tsx` | `GET /api/groups/[id]`, `GET /api/groups/[id]/members`, `PATCH /api/groups/[id]/members/[userId]`, `DELETE /api/groups/[id]/members/[userId]`, `POST /api/groups/[id]/invite-code` | OK |
| 05 | `app/(app)/bets.tsx` | `GET /api/meus-palpites`, `POST /api/meus-palpites`, `GET /api/me/pending-retroactive` | OK |
| 06 | `app/(app)/ranking.tsx` | `GET /api/leaderboard` | OK |
| 07 | `app/(app)/profile.tsx` | `GET /api/me`, `PATCH /api/me`, `PUT /api/me/password` | OK |
| 08 | `app/(app)/retroactive.tsx` | `GET /api/me/pending-retroactive`, `GET /api/groups/[id]/retroactive-guesses/pending`, `POST /api/groups/[id]/retroactive-guesses/respond` | OK |

## Checklist funcional

### Sessão

- [ ] Login com e-mail e senha válidos retorna para Home.
- [ ] Login com credenciais erradas mostra mensagem amigável.
- [ ] Token é persistido entre reinicializações do app.
- [ ] 401 dispara refresh uma única vez; logout se o refresh falhar.
- [ ] "Sair" apaga token/refresh e redireciona ao login.

### Home

- [ ] KPIs (posição, pontos, aproveitamento) são carregados do grupo ativo.
- [ ] Próxima partida aparece com countdown quando mercado está aberto.
- [ ] Destaques da rodada (mito/zebra/partida mais acertada) aparecem quando
      disponíveis.
- [ ] Banner de retroativo pendente leva para a tela de retroativos.
- [ ] Pull-to-refresh recarrega Home.

### Grupos

- [ ] Listagem de grupos com contagem de membros e código do convite.
- [ ] Long press em um grupo pede confirmação e o retira do usuário.
- [ ] Criar novo grupo com nome e descrição funciona e coloca o novo grupo
      como ativo.
- [ ] Entrar por código dispara preview (`invite/[code]`) antes de confirmar.
- [ ] Buscar (ícone lupa) filtra grupos públicos e permite solicitar entrada.
- [ ] Tela de detalhe mostra informações, código (copiar/regenerar para
      admin), lista de membros (aprovar/rejeitar/promover/remover para admin),
      botão "Definir como ativo" e "Sair do grupo".

### Palpites

- [ ] Rodada atual é carregada automaticamente do grupo ativo.
- [ ] Navegação de rodada anterior/próxima funciona.
- [ ] Placares são validados (apenas dígitos 0-99, ambos os lados exigidos).
- [ ] Mercado fechado impede edição e mostra "mercado fechado".
- [ ] Salvar palpites exibe sucesso e reload automático.
- [ ] Banner de retroativos pendentes para o grupo ativo linka para a tela de
      retroativos.

### Ranking

- [ ] Ranking do grupo ativo é carregado corretamente.
- [ ] Linha do próprio usuário destacada.
- [ ] Empty state quando nenhuma rodada foi apurada.

### Perfil

- [ ] Dados `name`/`email` refletem o backend.
- [ ] Atualizar nome persiste no backend e no `AuthContext`.
- [ ] Trocar senha valida tamanho mínimo, confirmação e senha atual (quando
      aplicável).
- [ ] Links de privacidade e termos abrem no navegador.
- [ ] Logout limpa sessão.

### Retroativos

- [ ] Lista de grupos com pendências é carregada a partir de
      `/api/me/pending-retroactive`.
- [ ] Ao abrir um grupo, rodadas pendentes são listadas com placar proposto e
      resultado final.
- [ ] "Aceitar" converte palpites propostos em efetivos na rodada.
- [ ] "Rejeitar" marca a proposta como rejeitada.
- [ ] Após responder, a lista é recarregada automaticamente.

## Comandos de verificação

```bash
# Mobile
npx tsc --noEmit
npm run lint
```

## Riscos residuais

- O backend apresenta migrations Prisma com estado `failed` em alguns bancos
  locais (`P3009`) — não impede runtime, mas pode quebrar `npm run build`.
  Requer `prisma migrate resolve` manual.
- `GET /api/groups/[id]` hoje retorna shape compatível com `Group` mínimo
  (sem `isOwner`/`membersCount`) em alguns ambientes antigos; se `isOwner`
  vier `undefined`, a UI trata o usuário como membro padrão.
