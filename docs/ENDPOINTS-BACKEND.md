# Endpoints do backend consumidos pelo MVP mobile

Referência **conceitual** dos endpoints da API `palpiteiros` (Next.js, rotas em
`src/app/api/**`) que o app mobile precisará. Este documento **não** define o
contrato final — ele orienta a implementação do cliente HTTP (fase 02) e sinaliza
possíveis ajustes que o backend precisará fazer para atender o mobile.

> Formato esperado de erro: JSON com `{ "error": { "code": string, "message": string } }`
> (a ser confirmado na fase 02 ao inspecionar o backend real).

## Convenções

- Base URL: `EXPO_PUBLIC_PALPITEIROS_API_BASE` (configurada por ambiente).
- Autenticação: header `Authorization: Bearer <token>` em todas as rotas
  privadas (ver seção "Ajustes esperados no backend").
- JSON em request e response; `Accept: application/json`.

## Autenticação e sessão

| Endpoint (conceitual) | Método   | Uso no app                                    | Ajuste backend?                                                                                                                            |
| --------------------- | -------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/api/auth/login`     | POST     | Autenticar com e-mail + senha; retorna token. | **Sim**: hoje o backend pode devolver cookie de sessão (web). Mobile precisa de token Bearer ou sessão compatível com `expo-secure-store`. |
| `/api/auth/register`  | POST     | Cadastro de novo usuário.                     | Verificar se existe rota equivalente e se aceita device/app como origem.                                                                   |
| `/api/auth/logout`    | POST     | Revogar token/sessão ao sair.                 | Opcional (client pode só apagar o token), mas ideal para revogação.                                                                        |
| `/api/auth/forgot`    | POST     | Iniciar fluxo de recuperação de senha.        | Verificar disponibilidade.                                                                                                                 |
| `/api/me`             | GET      | Dados do usuário logado (nome, e-mail, etc.). | Confirmar campos retornados.                                                                                                               |
| `/api/me/password`    | PUT/POST | Trocar senha do usuário logado.               | Confirmar existência.                                                                                                                      |

## Grupos

| Endpoint (conceitual)           | Método | Uso no app                                     | Ajuste backend?                                  |
| ------------------------------- | ------ | ---------------------------------------------- | ------------------------------------------------ |
| `/api/groups`                   | GET    | Listar grupos do usuário logado.               | Confirmar paginação/formato.                     |
| `/api/groups`                   | POST   | Criar grupo (nome, config básica).             | Confirmar campos aceitos.                        |
| `/api/groups/join`              | POST   | Entrar em grupo por código/convite.            | Confirmar contrato do código (ex.: slug, token). |
| `/api/groups/{id}`              | GET    | Detalhe do grupo (participantes, competições). | Confirmar payload.                               |
| `/api/groups/{id}/leave`        | POST   | Sair de um grupo.                              | Opcional para MVP.                               |
| `/api/groups/{id}/competitions` | GET    | Competições vinculadas ao grupo.               | Confirmar existência/contrato.                   |

## Palpites

| Endpoint (conceitual)                    | Método   | Uso no app                                                | Ajuste backend?                                                                          |
| ---------------------------------------- | -------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/api/groups/{id}/rounds`                | GET      | Listar rodadas da competição/grupo.                       | Confirmar formato.                                                                       |
| `/api/groups/{id}/rounds/{roundId}`      | GET      | Partidas da rodada, com status de mercado aberto/fechado. | **Sim**: garantir que o backend devolva `marketClosesAt` / `isClosed` para cada partida. |
| `/api/groups/{id}/rounds/{roundId}/bets` | GET      | Meus palpites já enviados para a rodada.                  | Confirmar existência.                                                                    |
| `/api/groups/{id}/rounds/{roundId}/bets` | POST/PUT | Enviar/atualizar palpites da rodada.                      | Backend deve validar mercado fechado e retornar erro padronizado.                        |
| `/api/me/bets`                           | GET      | Histórico "Meus palpites" (todas as rodadas).             | Verificar paginação.                                                                     |

## Ranking

| Endpoint (conceitual)                             | Método | Uso no app                                                  | Ajuste backend?           |
| ------------------------------------------------- | ------ | ----------------------------------------------------------- | ------------------------- |
| `/api/groups/{id}/leaderboard`                    | GET    | Classificação geral do grupo.                               | Confirmar paginação/sort. |
| `/api/groups/{id}/competitions/{cid}/leaderboard` | GET    | Classificação filtrada por competição.                      | Confirmar existência.     |
| `/api/me/ranking`                                 | GET    | Posição resumida do usuário nos grupos (opcional para MVP). | Opcional.                 |

## Perfil

| Endpoint (conceitual) | Método | Uso no app                     | Ajuste backend? |
| --------------------- | ------ | ------------------------------ | --------------- |
| `/api/me`             | GET    | Exibir nome/e-mail.            | Já listado.     |
| `/api/me`             | PATCH  | Atualizar nome (se permitido). | Opcional.       |
| `/api/me/password`    | PUT    | Trocar senha.                  | Já listado.     |

---

## Ajustes esperados no backend (candidatos a `docs/BLOQUEIOS-BACKEND.md`)

Os itens abaixo **provavelmente** precisam de trabalho no repositório
`palpiteiros` para o mobile funcionar bem. Quando uma fase (01–09) esbarrar em
qualquer um deles, registrar em `docs/BLOQUEIOS-BACKEND.md`:

1. **Autenticação via Bearer token** (não cookie). O Next.js hoje tende a usar
   cookies HTTP-only para o web; o mobile precisa de token explícito que o
   cliente coloca em `Authorization`. Alternativas aceitáveis:
   - Endpoint `/api/auth/login` que devolve `{ token, user }` além do cookie.
   - Ou suporte a `Authorization: Bearer` equivalente à sessão.
2. **Rota de cadastro (`/api/auth/register`)** expondo o mesmo shape de retorno
   do login (token + user), para que o app logue direto após cadastrar.
3. **Rota de refresh/validação** (ex.: `GET /api/me`) para detectar token
   expirado e derrubar a sessão local.
4. **Contrato de erro padronizado** (`{ error: { code, message } }` ou similar)
   para o cliente HTTP mapear e mostrar mensagens amigáveis.
5. **Flag de fechamento de mercado** por partida na resposta da rodada
   (ex.: `marketClosesAt` ISO-8601 ou `isClosed: boolean`).
6. **CORS/origens**: se o backend restringir origens, garantir que chamadas do
   app (User-Agent Expo/React Native) não sejam bloqueadas — em geral HTTPS a
   partir de mobile não envia `Origin`, mas vale validar.
7. **Convite de grupo**: formato do código (slug? token efêmero?) e rota
   estável para "entrar por convite".
8. **Logout/revogação** (opcional): endpoint para invalidar token server-side.

---

## Variável de ambiente da API (dev)

Configurar em `.env` / `.env.local` (não comitar valores reais), lidos via
`process.env.EXPO_PUBLIC_PALPITEIROS_API_BASE`:

- **Simulador iOS** (mesma máquina): `http://localhost:3000`
- **Emulador Android**: `http://10.0.2.2:3000` (alias do host na máquina).
- **Dispositivo físico na mesma LAN**: `http://IP-DA-MAQUINA:3000`
  (descobrir com `ipconfig getifaddr en0` no macOS ou `ip a` no Linux).
- **Produção**: URL HTTPS pública do deploy do `palpiteiros` (ex.:
  `https://palpiteiros.exemplo.com`).

> Detalhes finais (nome exato do arquivo `.env`, variáveis por ambiente,
> prefixo `EXPO_PUBLIC_`) são definidos na **fase 01 — setup e qualidade**.
