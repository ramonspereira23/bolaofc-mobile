# Palpites — limitações conhecidas (fase 06)

A fase 06 entrega o fluxo principal: seleção de rodada, visualização de
partidas, envio de palpites, feedback e bloqueio por mercado fechado. Abaixo
estão as limitações intencionais que **não** bloqueiam o MVP, mas merecem
atenção em fases futuras ou quando o backend estiver pronto.

## Enquanto o backend `/api/meus-palpites` não existir

- A feature usa **mock local** em `src/features/bets/betsApi.ts`,
  alternado por `EXPO_PUBLIC_USE_MOCK_AUTH=true`. Quando o endpoint real
  entrar no ar, basta trocar a flag.
- O mock oferece 3 rodadas simuladas:
  - Rodada 1: mercado fechado (placar final exibido).
  - Rodada 2: rodada atual, mercado aberto (fecha em ~2h).
  - Rodada 3: mercado aberto para daqui a ~26h.
- Os palpites enviados pelo mock ficam persistidos em AsyncStorage por grupo
  ativo (chave `palpiteiros.bets.mock.v1.<groupId>`).

## Scope atual do MVP

- Apenas **placar inteiro** (home × away). Não há mercados de odds,
  escalação, eventos especiais etc.
- **Sem histórico paginado** de "Meus palpites". Hoje mostramos apenas a
  rodada corrente. Adicionar rota `/api/me/bets` e nova tela/tab fica para
  depois do MVP (ver `ENDPOINTS-BACKEND.md`).
- **Sem offline queue**: se não há rede, o `apiClient` retorna erro
  (`kind: 'network'`), a UI mostra banner vermelho e **não finge** que
  salvou. Implementar queue resiliente (salvar draft local e sincronizar
  depois) fica para uma fase futura de confiabilidade.
- **Seletor de rodada é manual** (setas ‹ ›). Não buscamos da API a lista
  completa de rodadas; confiamos em rodadas numeradas a partir de 1. Quando
  o backend expuser `/api/rounds` (ou metadados de competição), trocamos
  por um picker adequado.
- **Otimismo**: optamos por **loading + revalidação** em vez de UI
  otimista. Motivo: o backend decide se a rodada ainda aceita o palpite
  (mercado fechado, cap de edits, etc.) e queremos a resposta autoritária
  antes de declarar sucesso ao usuário.

## Validações client-side

- Placares aceitos: inteiros 0–99 (dois dígitos no TextInput).
- Só é permitido enviar se **ambos os lados** do placar estiverem
  preenchidos e válidos para **cada partida** que teve edição. Se um lado
  for preenchido sem o outro, o botão de salvar fica desabilitado.
- Apenas partidas com `market.isOpen === true` são enviadas. Se o backend
  devolver mercado fechado após o usuário começar a digitar (rodada
  estourou), o save retorna 400 com `error` do servidor e o banner
  vermelho aparece.
- Não bloqueamos o clock do cliente: confiamos em `market.closesAt`
  devolvido pelo backend. O `CountdownLabel` é meramente cosmético.

## Contagem regressiva

- `src/components/CountdownLabel.tsx` atualiza a cada 60s. Precisão de 1
  minuto é suficiente — não vale gastar bateria com `setInterval` mais
  curto para um valor que a API é quem define de verdade.
- Depois que o tempo passa, mostramos "encerrado", mas a permissão real
  continua vindo do backend (`market.isOpen`).

## Acessibilidade

- Inputs de placar expõem `accessibilityLabel` descritivo
  (`Placar ${team.name}`).
- Ainda falta: scroll automático quando o teclado abre (avaliar
  `KeyboardAvoidingView` ou `react-native-keyboard-controller` em uma
  fase de polimento).
- Logos dos times são placeholders com iniciais enquanto a API não
  mandar URL (`team.logoUrl`). Quando chegar, o componente `Image` já
  cuida.
