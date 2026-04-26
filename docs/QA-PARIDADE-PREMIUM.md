# QA — Paridade com protótipo premium (Fase 09)

Referência visual: `docs/prompts/premium/*.md` (specs por tela). **Mock Figma/export:** não há arquivo de mock anexado ao repositório; itens abaixo foram conferidos contra o código + specs em markdown.

Legenda: ✅ alinhado à spec/código | ⚠️ parcial ou depende de validação manual em dispositivo | ❌ gap conhecido

---

## Home (`app/(app)/index.tsx` + componentes premium)

| Item | Status | Observação |
|------|--------|------------|
| Hero temporada (`SeasonHeroCard`) | ✅ | Gradient + métricas |
| Chip PRO | ✅ | `appDs.gold` / `AppChip` |
| KPIs (resumo) | ✅ | `SummaryStats` |
| Chip FORMA | ✅ | `FormChip` |
| `NextRoundCard` | ✅ | Countdown + CTA; timer com cleanup (`useCountdown`) |
| `ProBanner` | ✅ | Cópia premium |

---

## Grupos — lista (`app/(app)/groups/index.tsx`)

| Item | Status | Observação |
|------|--------|------------|
| `CreateGroupCard` | ✅ | a11y em `Pressable` |
| `GroupListItem` + badge Ativo | ✅ | `React.memo` + escudo com `accessibilityElementsHidden` |
| Empty state | ✅ | CTAs com `accessibilityRole` / `accessibilityLabel` |

---

## Grupos — ficha (`app/(app)/groups/[id].tsx`)

| Item | Status | Observação |
|------|--------|------------|
| Hero | ✅ | Conferir contra spec 04 |
| Tabs (visão / membros / convite) | ✅ | |
| Membros | ⚠️ | Validar lista longa em device |
| Convite (copiar / compartilhar) | ✅ | |

---

## Palpites (`app/(app)/bets.tsx`)

| Item | Status | Observação |
|------|--------|------------|
| `RoundBar` | ✅ | Setas com labels i18n |
| `MarketCountdownCard` | ✅ | Timer + resumo; intervalo adaptativo quando faltam menos de 2h |
| `MatchCard` (pending / incomplete / invalid / saved / locked) | ✅ | `React.memo` |
| Filtros + Save | ✅ | `TabSwitcher` + `AppButton` |

---

## Ranking (`app/(app)/ranking.tsx`)

| Item | Status | Observação |
|------|--------|------------|
| Tabs geral / rodada | ✅ | |
| Pódio (`RankPodium`) | ✅ | |
| `RankRow` + trend + destaque “você” | ✅ | `React.memo`; label a11y via i18n |
| Pull-to-refresh | ✅ | `refreshA11y` |

---

## Perfil (`app/(app)/profile/*`)

| Item | Status | Observação |
|------|--------|------------|
| Hero, KPIs, `PlanCard`, `ProfileMenu` | ✅ | Rotas internas em stack |
| Tela legada `profile.tsx` (se ainda roteada) | ⚠️ | Preferir stack `profile/index` |

---

## Onboarding / Login / Retroativo / Convite

| Tela | Status | Observação |
|------|--------|------------|
| Onboarding | ✅ | `Pressable` skip/CTA com labels |
| Login | ⚠️ | Revisar `LoginScreen` em passada futura |
| Retroativo | ✅ | Listas + CTAs com a11y mínima |
| Convite `[code]` | ⚠️ | Parcial — botões principais com role |

---

## Acessibilidade e contraste

| Verificação | Status | Observação |
|-------------|--------|------------|
| `Pressable` críticos com `accessibilityRole` + `accessibilityLabel` | ⚠️ | Cobertos nos fluxos premium principais; TalkBack/VO manual recomendado |
| Escudos placeholder | ✅ | `GroupInitialsShield` oculto ao leitor; `TeamBadge` com `image` + filhos não acessíveis |
| `textSecondary` em `surface` (AA 4.5:1) | ✅ | Token ajustado para ~5.1:1 em `#111827` |
| Imagens | ✅ | Sem `expo-image` no projeto — mantido `Image` RN |

---

## Performance

| Item | Status | Observação |
|------|--------|------------|
| `React.memo` em `GroupListItem`, `MatchCard`, `RankRow` | ✅ | |
| `FlatList` tuning (`keyExtractor`, `initialNumToRender`, …) | ✅ | `removeClippedSubviews` só Android |
| `useMemo` em listas derivadas | ✅ | Ex.: `visibleMatches` em palpites, `items` em grupos |
| `expo-image` | N/A | Não instalado (deliberado) |

---

## Checklist manual rápido

- [ ] Dark consistente em todas as telas.
- [ ] Nenhum flash branco em navegação.
- [ ] Poppins renderizando em todos os textos.
- [ ] Tab bar fixa e sem borda branca.
- [ ] Todos os chips PRO usam `appDs.gold`.
- [ ] Todos os chips “ativo” usam `appDs.primary`.
- [ ] Todos os status de palpite estão corretos.
- [ ] Countdown de mercado atualiza (1s quando faltam menos de 2h ao kickoff; caso contrário até 30s).
- [ ] Pull-to-refresh funciona em todas as listas.
- [ ] Skeletons aparecem em todos os loadings.

---

## Validação CI (local)

Rodar:

```bash
npm run lint && npm run typecheck && npm run test
```

**Última execução local:** `npm run lint`, `npm run typecheck` e `npm run test` — todos concluídos com sucesso (2026-04-23).
