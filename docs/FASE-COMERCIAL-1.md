# Fase Comercial 1 — Base Sólida (pré-lançamento)

Tracking de execução do plano descrito em
[`prompts/PRODUCT-STRATEGY-COMERCIAL.md`](./prompts/PRODUCT-STRATEGY-COMERCIAL.md).

A Fase 1 tem como objetivo: ter um produto com onboarding, empty states
acionáveis, deep links de convite, telemetria, crash reporting e polimento
visual antes de abrir para usuários reais.

## Entregue neste PR (Abr/2026)

### Onboarding

- [x] Tela `app/(auth)/onboarding.tsx` com 4 slides (welcome, grupos,
      palpites, notificações). FlatList horizontal com paginação nativa.
- [x] Flag persistida em AsyncStorage (`bolaofc.onboarding.done.v1`).
- [x] Gate em `app/_layout.tsx` manda o usuário novo para onboarding antes
      do login (só na primeira abertura).
- [x] Analytics: `onboarding_started`, `onboarding_completed`,
      `onboarding_skipped`.
- [x] Haptic feedback no avanço e conclusão.

### Empty states acionáveis

- [x] Home (sem grupo): CTA "Ir para Grupos" (já existia, melhorado no
      hero card).
- [x] Ranking (sem grupo + sem entradas): CTAs "Ir para Grupos" e
      "Palpitar agora" com ícones.
- [x] Groups: empty state já existia; mantido.
- [ ] Bets: empty state tem 1 CTA. Melhorar para 2 CTAs (criar + convite)
      ficou para próximo PR.

### Deep links de convite

- [x] `app/invite/[code].tsx` — tela pública de preview.
- [x] `scheme: ["bolaofc", "palpiteiros"]` em `app.json` (mantém compat).
- [x] `intentFilters` no Android apontando para `bolaofc.app/g/*`.
- [x] `associatedDomains: applinks:bolaofc.app` no iOS.
- [x] Queue `bolaofc.invite.pending.v1` em AsyncStorage. Se deep link é
      aberto sem sessão, guarda o code, manda pra login, e após login o
      gate redireciona para a tela de convite.
- [x] Analytics: `invite_previewed`, `invite_deeplink_opened`,
      `group_joined (via: 'deeplink')`.
- [ ] Backend: landing `/g/:code` com OG + `.well-known/*` para Universal
      Link funcionar fora do scheme — documentado em
      `BLOQUEIOS-BACKEND.md` seção 9.

### Telemetria (wrapper + eventos)

- [x] `src/lib/analytics/` com:
  - `events.ts` catalogando `AnalyticsEventMap` (tipado).
  - `index.ts` com `track`, `identify`, `resetAnalytics`,
    `setAnalyticsBackend`.
  - Backend atual: console logger em DEV; `setAnalyticsBackend` plugga
    PostHog/Firebase/Amplitude depois sem alterar call-sites.
- [x] Call-sites críticos integrados:
  - `app_opened` no boot do gate.
  - `login_*` / `signup_*` / `logout` no `AuthContext`.
  - `group_created` / `group_joined` / `group_left` / `group_switched`
    nos hooks de grupos.
  - `bet_saved` / `round_viewed` na tela de palpites.
  - `ranking_viewed` na tela de ranking.
  - `onboarding_*` na tela de onboarding.
  - `invite_*` na tela de convite.
  - `push_opt_in` no hook de consentimento de push.
- [ ] PostHog SDK: **não instalado** (evitar `npm install` sem validação).
      Próximo PR fará `npm i posthog-react-native` + `setAnalyticsBackend`
      apontando para `posthog.capture`.

### Crash/erro

- [x] `src/lib/errorReporting/` com API estável
      (`captureException`, `captureMessage`, `setErrorReportingUser`).
- [x] `setErrorReportingUser` chamado no `AuthGate` após login/logout.
- [ ] Sentry SDK: não instalado. Próximo PR: `npm i @sentry/react-native`
      + `setErrorReportingBackend` apontando para `Sentry.captureException`.

### Push notifications

- [x] `src/features/notifications/` com `pushAdapter` (stub que responde
      `undetermined`), `registerPushToken` (API client preparado),
      `usePushConsent` (hook) e tipos.
- [x] Endpoint `POST /api/mobile/devices` documentado em
      `BLOQUEIOS-BACKEND.md` seção 8.
- [ ] Instalar `expo-notifications` + `expo-device` e ativar
      `setPushAdapter(expoPushAdapter)` no boot — exemplo já comentado em
      `pushAdapter.ts`.
- [ ] UI `NotificationPrompt` (bottom sheet pós-1º palpite) — próximo PR.

### UI kit

- [x] `src/components/Skeleton.tsx` (Animated pulse, sem lib externa).
- [x] `src/components/Toast.tsx` + `ToastProvider` + `useToast()` global
      — 4 tons (success/error/warning/info) com animação e auto-dismiss.
- [x] Toast aplicado em:
  - `bets.tsx` (save success/error substituindo banner),
  - `invite/[code].tsx` (join success/error).

### Haptics

- [x] `src/lib/haptics/` usando `Vibration` nativo (sem lib extra).
- [x] Aplicado em: onboarding (tap/success), invite (tap/success),
      bets (tap/success/error).

### Tema dark (tokens prontos, sem ativar)

- [x] `src/theme/` agora exporta `palette.light` / `palette.dark`.
- [x] Hook `useAppColors()` devolve cores conforme `useColorScheme()`.
- [x] Compat 100%: `colors` export mantido apontando para `palette.light`
      — nenhuma tela existente precisou ser alterada.
- [ ] Migrar telas para `useAppColors()` e validar dark — Fase 2
      comercial.

### Profile

- [x] Bloco `Modo auth` só aparece em `env.isDev`. Em produção somos
      silenciosos sobre mock/backend (nunca deveria rodar mock em release
      mesmo, mas ficou belt-and-suspenders).

## Pendente para fechar a Fase 1

Estes itens são **bloqueadores** para fechar a Fase 1 com PRs menores —
NÃO foram feitos neste commit porque exigem `npm install` com potencial de
peer-dep conflict (já tivemos problema com `expo-image`) ou arquivos de
mídia novos:

1. **PostHog RN**: `npm i posthog-react-native`, criar
   `posthogProvider.tsx`, chamar `setAnalyticsBackend`.
2. **Sentry RN**: `npm i @sentry/react-native`, rodar `sentry-wizard`,
   `Sentry.init({ dsn: env.sentryDsn })` em `_layout.tsx`.
3. **Expo Notifications**: `npm i expo-notifications expo-device`,
   implementar `expoPushAdapter` (exemplo está em `pushAdapter.ts`).
4. **Assets de identidade visual**: substituir `assets/icon.png`,
   `assets/adaptive-icon.png`, `assets/splash-icon.png`, `assets/favicon.png`
   pelos finais do Bolão FC. Usar `npx expo install @expo/configure-splash-screen`
   para redimensionar automaticamente.
5. **Login local logo**: trocar o `Image` remoto na `LoginScreen.tsx` por
   `require('../../assets/logo.png')` quando o asset final existir —
   elimina dependência de CDN e o flash de fallback.
6. **NotificationPrompt UI** (bottom sheet pós-1º palpite com CTA
   "Ativar notificações").
7. **Bets empty state** com 2 CTAs (criar + tenho convite).

## Variáveis de ambiente novas

Adicionar no `.env` e no arquivo de build secrets (EAS) quando ativar:

```
EXPO_PUBLIC_POSTHOG_KEY=phc_xxxxxxxxxxxx
EXPO_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
EXPO_PUBLIC_SENTRY_DSN=https://xxxx@oXXX.ingest.sentry.io/XXXX
```

Nunca coloque nada secreto (server keys, database URLs) em
`EXPO_PUBLIC_*` — elas entram no bundle do cliente.
