# Escopo do MVP — Palpiteiros Mobile

Este documento define o recorte mínimo viável do aplicativo mobile **Palpiteiros**
(Expo + React Native + TypeScript). A fonte de dados é exclusivamente a API HTTPS
do repositório `palpiteiros` (Next.js) — o app **não** acessa banco, não guarda
chaves de terceiros (ex.: API-Futebol) e não duplica lógica de negócio do servidor.

## Princípios de escopo

- **Consumidor final**: o app é para o participante comum (criar/entrar em grupos,
  palpitar, ver ranking). Ferramentas de administração/operação ficam no painel
  web (outro repositório) e **fora** deste app.
- **Um código, duas lojas**: o mesmo projeto Expo gera binários para iOS e
  Android. Usamos `Platform.OS` / `Platform.select` somente quando inevitável.
- **Server-first**: cálculo de pontuação, fechamento de mercado, regras de
  grupo/competição e autorização ficam no backend. O mobile apenas exibe e envia
  intenções.
- **MVP enxuto**: entrar no ar com o fluxo principal funcionando bem, deixando
  refinamentos e recursos avançados para versões seguintes.

## Telas que entram no MVP

1. **Autenticação**
   - Tela de login (e-mail + senha).
   - Tela de cadastro (nome, e-mail, senha).
   - Tela de recuperação de senha (disparo de e-mail, se suportado no backend).
   - Logout a partir do Perfil.
2. **Grupos**
   - Lista dos grupos do usuário logado ("Meus grupos").
   - Criar grupo (nome + configurações básicas suportadas pela API).
   - Entrar em grupo por **código/convite**.
   - Detalhe do grupo (nome, participantes, competições vinculadas,
     link/atalho para ranking e palpites).
3. **Palpites**
   - Lista de rodadas/competições a palpitar no grupo atual.
   - Tela da rodada com partidas e inputs de palpite (placar / mercado
     definido pela API).
   - Envio/atualização de palpites respeitando **fechamento de mercado**
     (bloqueio quando a partida já começou).
   - Tela "Meus palpites" (histórico por competição/rodada).
4. **Ranking**
   - Classificação do grupo/competição com posição do usuário em destaque.
   - Estados vazios claros (ex.: "ranking será publicado após a 1ª rodada").
5. **Perfil e ajustes**
   - Dados básicos do usuário (nome, e-mail).
   - Troca de senha.
   - Sair da conta.
   - Informações do app (versão, links de privacidade/termos).

## Telas e funcionalidades **fora** do MVP

- Painel administrativo (criar competições, importar partidas, apurar
  resultados): **permanece** no painel web.
- Cadastro/edição manual de partidas, times ou placares — responsabilidade do
  servidor/painel.
- Notificações push ricas (apenas planejadas para fase futura; MVP pode ou não
  incluir um registro simples de device token, conforme a fase 09 definir).
- In-App Purchases / assinaturas pagas dentro do app.
- Gamificação avançada (badges, níveis, conquistas).
- Integração com redes sociais para login ou compartilhamento nativo.
- Modo offline completo / sincronização em background.
- Deep links complexos além do link de convite de grupo.
- Chat dentro do grupo (comentários, reações).
- Temas customizáveis pelo usuário (tema claro/escuro do sistema basta).
- Suporte a múltiplos idiomas (MVP em pt-BR).

## Premissas técnicas do MVP

- Autenticação via token de portador (Bearer) emitido pelo backend, armazenado
  em **armazenamento seguro** do dispositivo (fase 03 detalha).
- Todas as chamadas passam por um cliente HTTP centralizado com timeout,
  tratamento de erros padronizado e injeção automática do `Authorization`.
- Variáveis de ambiente via `EXPO_PUBLIC_*` (apenas dados não sensíveis; segredos
  ficam em EAS Secrets na fase 09).
- Builds de loja via **EAS Build** (iOS e Android) na fase final.

## Critérios de "pronto" do MVP

- Usuário consegue criar conta, logar, sair.
- Consegue criar um grupo novo e entrar em grupo existente por convite.
- Consegue palpitar numa rodada aberta e ver os palpites refletidos em
  "Meus palpites".
- Ranking do grupo aparece após fechamento de ao menos uma rodada.
- App instala e roda em iOS e Android a partir do **mesmo** codebase.
