# QA manual — Grupos (fase 05)

Checklist para validar a tab **Grupos** em iOS e Android (simulador ou Expo Go

- dispositivo físico). Roda tanto com o mock (padrão em dev) quanto contra o
  backend real (quando `/api/groups/*` estiver pronto — ver `BLOQUEIOS-BACKEND.md`).

> Pré-requisitos: app rodando (`npm run start`) e autenticado (qualquer
> email válido + senha com 6+ caracteres no mock).

## Lista de grupos

- [ ] Ao abrir a tab "Grupos" pela primeira vez, a lista carrega e mostra um
      grupo inicial de exemplo ("Turma do Brasileirão") no mock.
- [ ] Puxar a lista para baixo dispara o pull-to-refresh (spinner aparece) e
      atualiza os cards sem erro.
- [ ] Se estiver **offline** com backend real, a tela mostra uma mensagem de
      erro amigável (ex.: "Falha de conexão…") e um botão "Tentar novamente".
- [ ] Se a lista ficar vazia (ex.: após apagar o mock via
      `AsyncStorage.clear()`), aparece o estado vazio com ícone e CTAs de
      "Entrar" e "Criar" no topo.

## Criar grupo

- [ ] Tocar em **Criar** abre o bottom sheet com campos "Nome" e "Descrição".
- [ ] Botão **Criar grupo** fica desabilitado enquanto o nome está vazio.
- [ ] Ao criar com nome válido, o sheet fecha, o novo grupo aparece no topo
      da lista e é marcado como **ativo** automaticamente.
- [ ] Ao criar com nome em branco (apenas espaços), o sheet mostra erro
      inline "Nome é obrigatório" (mock) — no backend real, mostra a mensagem
      devolvida por `{ error }`.
- [ ] Descrição aceita até 160 caracteres.

## Entrar em grupo por convite

- [ ] Tocar em **Entrar** abre o sheet com campo "Código de convite".
- [ ] O input força uppercase automaticamente.
- [ ] Código com menos de 4 caracteres mantém o botão desabilitado.
- [ ] Código válido (ex.: `PALP-BR2026` no mock) associa o grupo e fecha o sheet.
- [ ] Código desconhecido no mock cria um grupo fake coerente com o código
      (ver `groupsApi.joinMock`). No backend real, código inválido deve mostrar
      a mensagem `{ error }` retornada.

## Grupo ativo

- [ ] Pressionar longamente um card na lista marca-o como ativo (badge "ativo"
      aparece e a borda vira verde).
- [ ] Tocar em "Definir como ativo" dentro do detalhe do grupo também funciona.
- [ ] O grupo ativo persiste entre aberturas do app (feche/reabra).

## Detalhe do grupo

- [ ] Tocar em um card abre a rota `/groups/:id` com header "Nome do grupo".
- [ ] Exibe corretamente: código de convite, contagem de membros, se sou
      dono/membro, data de criação e slug (quando disponível).
- [ ] Erro de carregamento (ex.: ID inexistente) mostra mensagem e botão
      "Voltar".
- [ ] Botão do sistema de voltar (iOS swipe / Android back) funciona.

## Safe area e plataforma

- [ ] Em iPhones com notch, o conteúdo não sobrepõe a barra superior.
- [ ] No Android com edge-to-edge, o conteúdo respeita as bordas.
- [ ] Sem warnings amarelos no terminal do Metro durante a navegação.

## Backend vs mock

- [ ] Com `EXPO_PUBLIC_USE_MOCK_AUTH=true` (padrão dev), todos os dados são
      locais (AsyncStorage). Perfeito para desenvolver UI.
- [ ] Com `EXPO_PUBLIC_USE_MOCK_AUTH=false` **e** backend implementado, as
      mesmas ações chamam `/api/groups*` — sem mudar tela/hook. Se qualquer
      item falhar, abrir issue linkando para este documento.
