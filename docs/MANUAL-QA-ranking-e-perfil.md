# Manual QA — Ranking, Perfil e Início

Checklist rápido para validar a fase 7 (ranking, perfil, home). Rodar com
`EXPO_PUBLIC_USE_MOCK_AUTH=true` (padrão em dev) e depois repetir contra o
backend real assim que os endpoints de [`BLOQUEIOS-BACKEND.md`](./BLOQUEIOS-BACKEND.md)
estiverem entregues.

## Preparação

- [ ] `npm run start -- --clear`, rodar no simulador iOS e/ou emulador Android.
- [ ] Em ambos, começar logado (modo mock permite qualquer e-mail válido + senha
      com 6+ caracteres).
- [ ] Definir um grupo como ativo na aba Grupos (pré-requisito para Home e
      Ranking exibirem dados).

## Início (tab Início)

- [ ] Sem grupo ativo: aparece card "Você ainda não escolheu um grupo." com CTA
      "Ir para Grupos" navegando para a aba correta.
- [ ] Com grupo ativo: card "Próxima partida" exibe dois times + horário + contagem
      regressiva (mercado aberto) ou badge "mercado fechado" (rodada encerrada).
- [ ] Card "Minha posição" mostra badge com a posição, pontos totais e quantidade
      de palpites. CTA "Ver ranking completo" navega para a tab Ranking.
- [ ] Em baixa conectividade (desligar Wi-Fi) a tela não trava — exibe loader
      inline e então (eventualmente) mensagens amigáveis.

## Ranking (tab Ranking)

- [ ] Sem grupo ativo: mostra estado vazio com instrução para escolher um grupo.
- [ ] Com grupo ativo: lista aparece ordenada por pontos (desc). Posição 1º no
      topo.
- [ ] Linha do usuário logado tem destaque (badge "você", borda verde, fundo
      `surfaceMuted`).
- [ ] Pull-to-refresh recarrega (spinner aparece e some ao completar).
- [ ] Erro de rede: mostra mensagem + link "Tentar novamente" que reexecuta a
      busca.
- [ ] VoiceOver: cada linha anuncia "Nº posição, Nome, X pontos" (accessibility
      label composta).

## Perfil (tab Perfil)

- [ ] Campo Nome vem preenchido com o usuário atual. Alterar nome e tocar
      "Salvar nome" exibe feedback "Nome atualizado." e atualiza o nome mostrado
      no Início/Ranking (via `updateUser` do AuthContext).
- [ ] Botão "Salvar nome" fica desabilitado enquanto não há mudança (estado
      `disabled` + cor esmaecida).
- [ ] Trocar senha:
  - [ ] Erro "A nova senha precisa ter pelo menos 6 caracteres." quando tamanho
        < 6.
  - [ ] Erro "As senhas não coincidem." quando nova ≠ repetição.
  - [ ] Em sucesso, limpa os 3 campos e exibe "Senha atualizada." (no mock a
        senha atual só precisa ter 6+ caracteres).
- [ ] Links "Política de privacidade" e "Termos de uso" abrem o navegador (URLs
      configuráveis via `EXPO_PUBLIC_PRIVACY_URL` e `EXPO_PUBLIC_TERMS_URL`).
- [ ] "Modo auth" mostra "mock (dev)" ou "backend real" conforme
      `EXPO_PUBLIC_USE_MOCK_AUTH`.
- [ ] "Versão do app" mostra a versão de `app.json`.
- [ ] Botão "Sair" derruba a sessão: o usuário é redirecionado à tela de login.

## 401 → logout automático

- [ ] Com `EXPO_PUBLIC_USE_MOCK_AUTH=false` e token forjado/expirado, qualquer
      chamada protegida (grupos, palpites, ranking, perfil) deve redirecionar de
      volta para a tela de login sem travar.
- [ ] No modo mock essa regra não dispara (o mock nunca devolve 401). Para
      testar, derrubar manualmente o valor no SecureStore e apontar
      `EXPO_PUBLIC_PALPITEIROS_API_BASE` para um backend que retorne 401.

## Acessibilidade

- [ ] Todos os botões tocáveis têm `accessibilityRole="button"` (ou `link`) e
      rótulo (`accessibilityLabel` ou texto legível).
- [ ] Botões pequenos (setas de rodada, links "Entrar/Sair") têm `hitSlop` de
      ao menos 8 em todas as direções.
- [ ] Contraste ok em textos principais (`textPrimary` sobre `background` e
      `textOnPrimary` sobre `primary`).
