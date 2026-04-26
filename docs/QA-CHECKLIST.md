# QA Checklist — Palpiteiros Mobile

Passo a passo de regressão antes de promover a versão mobile (Expo Go em dev;
simuladores/emuladores em staging; build EAS em produção). Rodar em **iOS** e
**Android** — iOS no simulador + um iPhone físico, Android no emulador + um
Pixel físico quando possível.

> Já existem checklists específicos por feature: [`MANUAL-QA-grupos.md`](./MANUAL-QA-grupos.md),
> [`MANUAL-QA-ranking-e-perfil.md`](./MANUAL-QA-ranking-e-perfil.md),
> [`PALPITES-LIMITACOES.md`](./PALPITES-LIMITACOES.md). Este arquivo é o QA
> consolidado, agrupando os passos por jornada do usuário.

## 0. Ambiente

- [ ] `.env` aponta para o backend correto (dev local, staging ou produção).
- [ ] `EXPO_PUBLIC_USE_MOCK_AUTH` combinado com o cenário: `true` para dev sem
      backend, `false` para validar o backend real.
- [ ] `npm run start -- --clear` com cache limpo antes de começar o ciclo.
- [ ] Simulador iOS **e** emulador Android abertos (ou 2 devices físicos).
- [ ] Limpar SecureStore/AsyncStorage quando houver sessão antiga (`Reset` do
      simulador ou desinstalar/instalar no device físico).

## 1. Autenticação

- [ ] Tela inicial carrega em **Login** quando não há sessão.
- [ ] Badge amarelo "Modo mock ativo" aparece quando `EXPO_PUBLIC_USE_MOCK_AUTH=true`.
- [ ] Login com e-mail válido + senha `≥ 6` caracteres: entra na tab Início.
- [ ] Login com senha curta mostra erro inline (sem derrubar o app).
- [ ] Alternar para **Criar conta**, preencher nome/e-mail/senha e submeter:
      entra logado automaticamente.
- [ ] Fechar e reabrir o app: sessão é hidratada do SecureStore (continua
      logado).
- [ ] "Sair" (na aba Perfil) volta para a tela de Login; reabrir o app começa
      deslogado.
- [ ] 401 global (backend real): após invalidar o token no servidor, qualquer
      ação protegida derruba a sessão e volta à Login.

## 2. Tab Início

- [ ] Saudação exibe o nome do usuário.
- [ ] Sem grupo ativo: card "Você ainda não escolheu um grupo" com CTA "Ir
      para Grupos" navegando corretamente.
- [ ] Com grupo ativo: card "Próxima partida" mostra dois times, horário e
      contagem regressiva (mercado aberto) ou badge "mercado fechado".
- [ ] Card "Minha posição" traz posição + pontos + quantidade de palpites, e
      CTA "Ver ranking completo" navega para Ranking.
- [ ] Offline: não trava; loaders aparecem e eventualmente as mensagens
      amigáveis de erro.

## 3. Tab Grupos (detalhado em `MANUAL-QA-grupos.md`)

- [ ] Lista vazia: empty state com CTAs "Criar" e "Entrar".
- [ ] Criar grupo: bottom sheet aceita nome + descrição, confirma e inclui na
      lista.
- [ ] Entrar por convite: aceita códigos de ao menos 4 caracteres.
- [ ] Marcar/desmarcar grupo ativo: estado persiste ao fechar o app.
- [ ] Abrir detalhe: mostra metadados e botão de ativação.
- [ ] Pull-to-refresh recarrega a lista.

## 4. Tab Palpites (detalhado em `PALPITES-LIMITACOES.md`)

- [ ] Sem grupo ativo: empty state pedindo para escolher grupo.
- [ ] Com grupo ativo: rodada atual abre, partidas listadas com inputs de
      placar (0–99).
- [ ] Rodada encerrada (rodada 1 no mock): inputs ficam bloqueados e badge
      "mercado fechado" visível por partida.
- [ ] Rodada aberta (rodada 2 no mock): inputs editáveis; salvar palpites
      mostra banner verde "Palpites salvos com sucesso.".
- [ ] Fechar e reabrir a tab: palpites persistem no mock (AsyncStorage).
- [ ] Contagem regressiva para o fechamento do mercado atualiza a cada minuto
      em partidas próximas do fechamento.
- [ ] Botão "Salvar" fica desabilitado enquanto não há alterações e durante o
      submit.

## 5. Tab Ranking (detalhado em `MANUAL-QA-ranking-e-perfil.md`)

- [ ] Sem grupo ativo: empty state pedindo grupo.
- [ ] Com grupo ativo: lista ordenada por pontos desc.
- [ ] Linha do usuário logado tem destaque (badge "você", borda verde).
- [ ] Pull-to-refresh reexecuta a busca.
- [ ] Erro de rede: mensagem + botão "Tentar novamente".

## 6. Tab Perfil

- [ ] Nome vem preenchido; editar e salvar mostra "Nome atualizado." e o nome
      também muda no Início/Ranking (state global do AuthContext).
- [ ] Trocar senha: valida tamanho mínimo 6 e conferência entre nova/repita.
- [ ] Sucesso limpa os campos e mostra "Senha atualizada.".
- [ ] Links "Política de privacidade" e "Termos de uso" abrem o navegador nas
      URLs configuradas (`EXPO_PUBLIC_PRIVACY_URL`/`EXPO_PUBLIC_TERMS_URL`).
- [ ] "Modo auth" e "Versão do app" exibem informações corretas.
- [ ] "Sair" derruba a sessão.

## 7. Navegação e layout

- [ ] Safe-area respeitada em iPhone com notch e Android com câmera frontal em
      buraco.
- [ ] Tab bar mostra Início, Grupos, Palpites, Ranking, Perfil nesta ordem.
- [ ] Voltar de rotas com Stack (ex.: detalhe de grupo) funciona via gesto e
      botão nativo.
- [ ] App em orientação landscape segue utilizável (tela não quebra).

## 8. Acessibilidade

- [ ] VoiceOver (iOS) e TalkBack (Android) leem corretamente botões principais
      (Entrar, Salvar, Sair, Salvar palpites, Ver ranking).
- [ ] Botões pequenos (setas de rodada, links secundários) têm `hitSlop` ≥ 8
      em todas as direções.
- [ ] Contraste de texto: `textPrimary` sobre `background` e
      `textOnPrimary` sobre `primary` legíveis em ambiente claro/escuro do
      sistema (app usa apenas modo claro por enquanto).

## 9. Saúde do app

- [ ] Não há `console.warn`/`console.error` novos em bundle de produção (somente
      mensagens esperadas: mock badge e aviso de `.env` ausente em dev).
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`
      verdes (já cobertos no CI, mas reveja antes da tag/release).
- [ ] Se usar backend real, confirmar com DevTools da rede: todas as chamadas
      usam HTTPS; cabeçalho `Authorization: Bearer <token>` presente; nenhum
      endpoint retorna 500/HTML no caminho feliz.

---

Ao fechar o QA, anexar esta lista no PR (ou em um ticket) com os ítens
marcados e prints/vídeo curto dos fluxos críticos (login, palpite salvo,
grupo ativo trocado, sair).
