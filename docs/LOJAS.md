# Publicação nas lojas — Palpiteiros Mobile

Documento operacional para preparar e enviar builds do `palpiteiros-mobile`
para **App Store (Apple)** e **Google Play**, usando **EAS Build** e
**EAS Submit**. Nada aqui substitui as políticas oficiais das lojas — antes de
lançar consulte as páginas "App Review Guidelines" (Apple) e "Developer
Policy Center" (Google).

> Todos os identificadores usam o placeholder `com.exemplo.palpiteiros`.
> **Antes do build real**, troque para o bundle/package final aprovado com o
> time (ex.: `app.palpiteiros.mobile`). Os lugares a atualizar estão
> listados em [§ 6 — Checklist de "pre-flight"](#6-checklist-pré-build).

## 1. Pré-requisitos de conta

### Apple (iOS)

- Conta Apple Developer (**US$ 99/ano**) ativa e com acordos aceitos em
  `https://appstoreconnect.apple.com/agreements`.
- Acesso de administrador ou App Manager ao time (`appleTeamId`).
- **App ID** criado em `https://developer.apple.com/account/resources/identifiers`
  com o bundle identifier final (ex.: `com.exemplo.palpiteiros`).
- Registro do app em App Store Connect com o mesmo bundle — anote o
  `ascAppId` (número interno usado pelo EAS).

### Google (Android)

- Conta Google Play Console (**US$ 25 por vida**).
- App criado no Play Console com o `applicationId` final
  (ex.: `com.exemplo.palpiteiros`).
- Acordo de distribuição aceito.
- **Service Account** no Google Cloud com acesso ao Play Developer API;
  exportar JSON e salvar **fora do Git** em `secrets/play-service-account.json`
  (o diretório `secrets/` já é ignorado — ver `.gitignore`).

### Expo / EAS

- Conta em `https://expo.dev` com um **projeto** vinculado ao app (rodar
  `npx eas init` na primeira vez; ele atualiza `app.json > extra.eas.projectId`).
- EAS CLI versionada no projeto via `devDependencies` (`eas-cli` no
  `package.json`) — use `npx eas ...` para garantir a versão correta em CI.
- **Owner do projeto** preenchido em `app.json > owner` com o username/
  organização Expo (evita builds indo para o bucket errado).
- **EAS Secrets** para tokens sensíveis: API base de produção (se não for
  público), chaves de serviços terceiros etc. NUNCA commite estes valores.

## 2. Como o projeto está configurado

- `app.json`:
  - `expo.name`: "Palpiteiros" (nome público visível nas lojas).
  - `expo.slug`: `palpiteiros-mobile` (identificador interno no Expo).
  - `expo.scheme`: `palpiteiros` (deep link; usado por Expo Router).
  - `expo.ios.bundleIdentifier`: `com.exemplo.palpiteiros` (placeholder).
  - `expo.android.package`: `com.exemplo.palpiteiros` (placeholder).
  - `expo.ios.config.usesNonExemptEncryption = false` + `ITSAppUsesNonExemptEncryption = false`:
    declaram que o app **não** usa criptografia proprietária (usamos apenas
    HTTPS padrão do sistema) — reduz formulário de exportação da Apple.
  - `expo.android.permissions = ["INTERNET"]`: única permissão reivindicada.
  - `expo.version = "1.0.0"`, `expo.ios.buildNumber = "1"`,
    `expo.android.versionCode = 1`: bump manual por release (o perfil
    `production` do EAS tem `autoIncrement: true` para `buildNumber`/
    `versionCode`).
- `eas.json`:
  - **development**: `developmentClient: true`, simulador iOS, APK Android,
    usa mock de auth (`EXPO_PUBLIC_USE_MOCK_AUTH=true`).
  - **preview**: distribuição **interna** (TestFlight interno / Play
    Internal), usa backend de staging (ajustar a URL).
  - **production**: distribuição pública, AAB Android, auto-incrementa
    build number/version code.
- **Permissões efetivas** do app hoje: somente **Internet**. Não usamos
  câmera, biblioteca de fotos, localização, contatos, notificações, etc.
- **Dados de usuário**: o backend é 100% HTTPS e pertence ao domínio do
  Palpiteiros; não compartilhamos dados com terceiros no MVP.

## 3. Comandos principais

Todos os comandos abaixo assumem que você rodou `npm install` e está na raiz
do projeto. Prefira `npx eas` para travar na versão do `package.json`.

```bash
npx eas whoami               # confere se está logado na conta certa
npx eas login                # faz login se precisar
npx eas init                 # (1x) cria projeto no Expo e grava projectId

# Build para desenvolvimento local (simulador iOS/APK Android)
npm run eas:build:preview:ios
npm run eas:build:preview:android

# Build interno para TestFlight/Play Internal (staging)
npx eas build --platform all --profile preview

# Build de produção (App Store + AAB Play)
npm run eas:build:production:ios
npm run eas:build:production:android
# ou tudo junto:
npx eas build --platform all --profile production

# Submit (depois do build pronto com o ID ou URL)
npm run eas:submit:ios
npm run eas:submit:android
```

Dicas:

- **Credenciais iOS**: na primeira vez o EAS pergunta se pode gerar
  certificados automaticamente. Aceite — ele armazena na conta Expo.
- **Credenciais Android**: da mesma forma, o EAS cria keystore gerenciado;
  **não** recrie após a primeira publicação, senão o Play rejeita a
  atualização (mudança de assinatura).
- **Variáveis de ambiente**: `EXPO_PUBLIC_PALPITEIROS_API_BASE` e
  `EXPO_PUBLIC_USE_MOCK_AUTH` já são injetadas por perfil em `eas.json`. Se
  for usar **EAS Secrets**, prefira o `preview`/`production` puxarem via
  `eas env:create` + referência em `eas.json` (`env`: `$MINHA_SECRET`).

## 4. App Privacy / Data Safety

Os dois formulários pedem basicamente as mesmas informações. Preencha com:

### Apple — App Privacy (App Store Connect)

- **Data linked to the user**: _Email address_ (somente para login/
  autenticação; obrigatório para o funcionamento).
- **Data not linked to the user**: _Diagnostics_ apenas se decidirmos
  adicionar Sentry/Crashlytics no futuro. Hoje **não enviamos nada**.
- **Tracking**: **Não** rastreamos o usuário em outros apps/sites. Declare
  **"Data Not Used to Track You"**.
- **Third parties**: nenhum no MVP (usamos só o backend próprio do
  Palpiteiros via HTTPS e Expo/EAS como infra de build, que não é data
  collection em runtime).

### Google — Data Safety (Play Console)

- **Data collected**: _Personal info → Email address_ (required, for account
  management).
- **Data shared**: nenhum.
- **Data is encrypted in transit**: **Sim** (HTTPS).
- **Users can request data deletion**: descreva o fluxo via e-mail para o
  suporte enquanto não há endpoint self-service. Documente o endereço
  público na política de privacidade.

## 5. Política de privacidade e termos

- URLs configuráveis em `.env` via `EXPO_PUBLIC_PRIVACY_URL` e
  `EXPO_PUBLIC_TERMS_URL`. Os padrões `https://palpiteiros.app/privacidade`
  e `/termos` são **placeholders** — substitua pelas URLs reais hospedadas
  antes de enviar para análise.
- Idealmente as páginas falam em pt-BR (público-alvo) e en-US (requisito da
  Apple para alguns países).
- A política precisa descrever: dados coletados (e-mail, nome), finalidade
  (identificação no ranking/grupos), retenção e contato para exclusão.

## 6. Checklist pré-build

Antes de rodar `eas build --profile production`:

- [ ] Trocar `com.exemplo.palpiteiros` por bundle/package reais em: - `app.json > expo.ios.bundleIdentifier` - `app.json > expo.android.package` - `eas.json > submit.production.ios.*` (appleId, ascAppId, teamId)
- [ ] Atualizar `app.json > owner` e `extra.eas.projectId` (após `eas init`).
- [ ] Bater `version`, `buildNumber`, `versionCode` (production auto-incrementa,
      dev/preview não).
- [ ] Substituir ícones placeholder em `assets/` (icon, adaptive-icon,
      splash-icon, favicon) pelos oficiais 1024×1024 (iOS) e adaptive
      foreground transparente (Android).
- [ ] Configurar URLs reais em `EXPO_PUBLIC_PRIVACY_URL` e
      `EXPO_PUBLIC_TERMS_URL` (EAS Secret ou valores direto em `eas.json`).
- [ ] Confirmar backend de produção no perfil `production` de `eas.json` +
      `EXPO_PUBLIC_USE_MOCK_AUTH=false`.
- [ ] Garantir que o backend expôs os endpoints bloqueadores
      (`docs/BLOQUEIOS-BACKEND.md`) — sem eles o app trava na primeira tela
      de Login real.
- [ ] Rodar `npm run typecheck && npm run lint && npm run format:check && npm test`
      localmente (o CI também roda, mas bom ter verde antes).
- [ ] Testar build **preview** em dispositivo físico (TestFlight interno e
      Play Internal testing) antes de promover para public release.

## 7. Submissão

- **Apple**: `npx eas submit --platform ios --profile production`. Depois
  entre no App Store Connect, complete metadados (screenshots iPhone 6.9",
  iPhone 6.7", iPad 13"), descrição, keywords, preço (grátis), categoria
  ("Sports" é a mais próxima de Palpites esportivos) e envie para revisão.
- **Google**: `npx eas submit --platform android --profile production`.
  No Play Console, complete o _Store listing_, _App content_ (privacy,
  target audience 18+, ads → **No ads**), _Data safety_ e promova o
  rollout de `internal → closed testing → production`.

## 8. Não-commitar segredos

- `secrets/play-service-account.json`: key do service account do Google (referenciada em `eas.json`).
- Arquivos `.p8`, `.p12`, `.jks`, `.mobileprovision`, `google-services.json`
  e `GoogleService-Info.plist`: todos já estão no `.gitignore`.
- Variáveis sensíveis em CI: usar **EAS Secrets** (`npx eas env:create`) e
  nunca exportar para logs públicos. O workflow do repositório
  (`.github/workflows/ci.yml`) só roda `typecheck/lint/test`, não executa
  EAS — builds oficiais saem do EAS Cloud ou localmente com credenciais
  autenticadas.

---

Dúvidas frequentes ficam em issues do repositório `palpiteiros-mobile` com a
label `loja`. Não atualize este doc sem avisar o time.
