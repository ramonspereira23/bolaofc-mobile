# Palpiteiros Mobile

App oficial do **Palpiteiros** para usuário final, construído em **Expo + React
Native + TypeScript**. Consome exclusivamente a API HTTPS do repositório
`palpiteiros` (Next.js); não acessa banco, não embute chaves de terceiros e não
duplica lógica de negócio do servidor.

## Um código, duas lojas — e por quê

- **Um único codebase** em TypeScript/React Native atende **Android e iOS** a
  partir do mesmo projeto Expo — não há repositório paralelo por plataforma.
- **Diferenças pontuais** entre plataformas (permissões em `app.json`, deep
  links, comportamentos nativos específicos) são tratadas com `Platform.OS` /
  `Platform.select`; o fluxo de telas e as chamadas HTTP são compartilhados.
- **Backend compartilhado**: web e mobile consomem a mesma API do repositório
  `palpiteiros`. A URL base é configurada em `EXPO_PUBLIC_PALPITEIROS_API_BASE`.
- **Builds de loja via EAS** (Expo Application Services): a publicação no
  Google Play (Android) e Apple App Store (iOS) é feita com `eas build` e
  `eas submit` na **fase 09** do plano em `docs/prompts/`.
- **Assinaturas e credenciais de loja** (certificados iOS, keystore Android,
  perfis de provisionamento) ficam sob gestão do EAS/contas da empresa, fora
  deste repositório.

## Como rodar em desenvolvimento (resumo)

Projeto com **dev client** (`expo-dev-client`): o dia a dia sobe o **Metro** e abre o app nativo no simulador/emulador.

```bash
npm install
npm start                  # Metro na porta padrão 8081 (iOS / uso geral)
npm run start:android      # Metro só na 8082 (use em paralelo com o terminal do iOS)
npm run android            # build + emulador + bundler na 8082 (evita conflito com Metro do iOS na 8081)
npm run ios                # compila + instala dev client no Simulator + Metro (primeira vez e após mudança nativa)
npm run ios:metro          # só Metro + Simulator na 8081 (depois que o dev client já estiver instalado)
```

O QR code no terminal é **normal** (serve para build de desenvolvimento no físico). Com emulador já aberto, o que vale é o deep link `palpiteiros://…` apontando para o Metro certo (**8081** no fluxo iOS padrão, **8082** no `npm run android`). O prompt “Metro waiting…” **não some** — é assim mesmo; o que importa é o app no emulador carregar. Se ficar em branco ou erro de bundle, no terminal do Expo tecle **`r`** (reload).

**iOS + Android ao mesmo tempo:** deixe um terminal com `npm start` (8081) para o Simulator e outro com `npm run start:android` **ou** use só `npm run android`, que já sobe o bundler na **8082** para o dev client Android não disputar a porta com o iOS.

**Android:** primeira vez ou mudança nativa → rode `npm run android` de novo (ou `npx expo prebuild --platform android` quando mudar nativo).

**iOS:** se aparecer “No development build … installed”, rode **`npm run ios`** (é o `expo run:ios` e instala o app no Simulator).

**Só Android na 8081 (comportamento antigo):** `npx expo run:android --port 8081` ou `npx expo start --port 8081`.

**APK de teste (API de produção no bundle)** — EAS na nuvem; exige `eas login`:

```bash
npm run eas:build:apk
```

(Perfil `apk-production` em `eas.json`; URL da API vem do perfil `production`.)

Configure a URL da API no `.env` antes de `android`/`ios` locais:

- **Simulador iOS**: `EXPO_PUBLIC_PALPITEIROS_API_BASE=http://127.0.0.1:3010` (ou a porta do seu `palpiteiros`)
- **Emulador Android**: `EXPO_PUBLIC_PALPITEIROS_API_BASE=http://10.0.2.2:3010`
- **Dispositivo físico (LAN)**: `http://IP-DA-MAQUINA:3010`
- **APK EAS**: definido no `eas.json` (hoje produção aponta para o deploy público do backend).

> O arquivo `.env` oficial e o fluxo de variáveis por ambiente são definidos na
> **fase 01** (`docs/prompts/01-setup-projeto-e-qualidade.md`).

## Documentação interna

- **Orquestração das fases (plano de execução)**:
  [`docs/prompts/README-ORQUESTRACAO-CURSOR.md`](./docs/prompts/README-ORQUESTRACAO-CURSOR.md)
- **Escopo do MVP**: [`docs/ESCOPO-MVP.md`](./docs/ESCOPO-MVP.md)
- **Endpoints do backend consumidos pelo mobile**:
  [`docs/ENDPOINTS-BACKEND.md`](./docs/ENDPOINTS-BACKEND.md)
- **Bloqueios dependentes do backend** (quando surgirem):
  [`docs/BLOQUEIOS-BACKEND.md`](./docs/BLOQUEIOS-BACKEND.md)
- **Cliente HTTP e contrato de erro**:
  [`docs/API-CLIENT.md`](./docs/API-CLIENT.md)
- **Autenticação mobile (contrato esperado do backend)**:
  [`docs/BACKEND-AUTH-MOBILE.md`](./docs/BACKEND-AUTH-MOBILE.md)
- **QA consolidado (iOS + Android)**:
  [`docs/QA-CHECKLIST.md`](./docs/QA-CHECKLIST.md)
- **Publicação nas lojas (EAS Build/Submit, App Privacy, Data Safety)**:
  [`docs/LOJAS.md`](./docs/LOJAS.md)
- **Fase atual de execução**: [`docs/FASE-ATUAL.txt`](./docs/FASE-ATUAL.txt)

## Regras do repositório

- Não embutir credenciais ou chaves de API; o mobile só conversa por HTTPS com
  a API pública do `palpiteiros`.
- Textos de documentação e mensagens de UI voltadas ao usuário final em
  **português do Brasil**.
- Mudanças seguem o plano em `docs/prompts/` fase a fase; uma fase por commit.
