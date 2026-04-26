/**
 * API de palpites. Real → `/api/meus-palpites` (GET por rodada, POST para
 * salvar). Mock → gera rodada simulada e persiste palpites por grupo em
 * AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  Round,
  RoundMatrix,
  RoundMatrixGuessCell,
  RoundMatrixMatch,
  RoundMatrixParticipant,
  SaveGuessesInput,
} from './types';
import { ApiError, apiClient } from '../../lib/api';
import { env } from '../../lib/env';
import { pickTeamLogoRaw } from '../../lib/url/pickTeamLogoRaw';
import { resolvePublicAssetUrl } from '../../lib/url/resolvePublicAssetUrl';

const MOCK_BETS_KEY = (groupId: string) => `palpiteiros.bets.mock.v1.${groupId}`;

function readString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'bigint') return value.toString();
  return null;
}

function readNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeCell(raw: unknown): RoundMatrixGuessCell {
  if (typeof raw === 'string') {
    const text = raw.trim();
    const m = text.match(/^(\d{1,2})\s*[xX\-:]\s*(\d{1,2})$/);
    if (m) {
      return {
        homeScore: Number(m[1]),
        awayScore: Number(m[2]),
        hasGuess: true,
        locked: false,
      };
    }
    return { homeScore: null, awayScore: null, hasGuess: text.length > 0 };
  }
  if (!raw || typeof raw !== 'object') {
    return { homeScore: null, awayScore: null };
  }
  const v = raw as Record<string, unknown>;
  const home =
    readNumber(v.homeScore) ??
    readNumber(v.home) ??
    readNumber(v.mandante) ??
    readNumber(v.scoreHome) ??
    readNumber(v.homeGoals) ??
    readNumber(v.goalsHome) ??
    readNumber(v.golsMandante) ??
    readNumber(v.guessHomeScore) ??
    readNumber(v.guessHome) ??
    readNumber(v.palpiteMandante);
  const away =
    readNumber(v.awayScore) ??
    readNumber(v.away) ??
    readNumber(v.visitante) ??
    readNumber(v.scoreAway) ??
    readNumber(v.awayGoals) ??
    readNumber(v.goalsAway) ??
    readNumber(v.golsVisitante) ??
    readNumber(v.guessAwayScore) ??
    readNumber(v.guessAway) ??
    readNumber(v.palpiteVisitante);
  const locked = Boolean(v.locked ?? v.isLocked ?? v.closed);
  const hasGuess =
    Boolean(v.hasGuess ?? v.guessed ?? v.submitted ?? v.hasBet ?? v.palpiteEnviado) ||
    (home != null && away != null);
  return {
    homeScore: home,
    awayScore: away,
    hasGuess,
    locked,
  };
}

function parseGuessesBucket(raw: unknown): Record<string, RoundMatrixGuessCell> {
  const out: Record<string, RoundMatrixGuessCell> = {};
  const put = (key: string, cell: RoundMatrixGuessCell) => {
    out[key] = cell;
    const compact = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (compact) out[compact] = cell;
  };
  if (!raw) return out;

  if (Array.isArray(raw)) {
    raw.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const v = item as Record<string, unknown>;
      const key =
        readString(v.participantId) ??
        readString(v.userId) ??
        readString(v.memberId) ??
        readString(v.user?.toString?.()) ??
        readString(v.name) ??
        `p-${idx + 1}`;
      put(key, normalizeCell(v));
    });
    return out;
  }

  if (typeof raw === 'object') {
    for (const [key, cell] of Object.entries(raw as Record<string, unknown>)) {
      put(String(key), normalizeCell(cell));
    }
  }
  return out;
}

function attachGuessesFromEntries(
  matches: RoundMatrixMatch[],
  entries: Array<{ participantKey: string; matchKey: string; cell: RoundMatrixGuessCell }>,
): void {
  const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  const matchById = new Map<string, RoundMatrixMatch>();
  matches.forEach((m, idx) => {
    matchById.set(m.id, m);
    matchById.set(normalize(m.id), m);
    matchById.set(String(idx), m);
    matchById.set(String(idx + 1), m);
  });
  entries.forEach(({ participantKey, matchKey, cell }) => {
    const target = matchById.get(matchKey) ?? matchById.get(normalize(matchKey));
    if (!target) return;
    target.guessesByParticipantId[participantKey] = cell;
    const compact = participantKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (compact) target.guessesByParticipantId[compact] = cell;
  });
}

function hydrateGuessesFromTopLevel(
  raw: Record<string, unknown>,
  matches: RoundMatrixMatch[],
): void {
  const directEntries: Array<{ participantKey: string; matchKey: string; cell: RoundMatrixGuessCell }> = [];
  const topLevel = raw.guesses ?? raw.palpites ?? raw.bets;

  // Formato: [{ participantId, matchId, homeScore, awayScore, ... }]
  if (Array.isArray(topLevel)) {
    topLevel.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const v = item as Record<string, unknown>;
      const participantKey =
        readString(v.participantId) ??
        readString(v.userId) ??
        readString(v.memberId) ??
        readString(v.userName) ??
        readString(v.name);
      const matchKey =
        readString(v.matchId) ??
        readString(v.fixtureId) ??
        readString(v.gameId) ??
        readString((v.match as Record<string, unknown> | undefined)?.id) ??
        readString((v.fixture as Record<string, unknown> | undefined)?.id);
      if (!participantKey || !matchKey) return;
      directEntries.push({ participantKey, matchKey, cell: normalizeCell(v) });
    });
  }

  // Formato: { participantId: { matchId: {homeScore, awayScore} } }
  if (topLevel && typeof topLevel === 'object' && !Array.isArray(topLevel)) {
    Object.entries(topLevel as Record<string, unknown>).forEach(([participantKey, bucket]) => {
      if (!bucket || typeof bucket !== 'object') return;
      if (Array.isArray(bucket)) {
        bucket.forEach((item, i) => {
          if (!item || typeof item !== 'object') return;
          const v = item as Record<string, unknown>;
          const matchKey =
            readString(v.matchId) ??
            readString(v.fixtureId) ??
            readString(v.gameId) ??
            readString((v.match as Record<string, unknown> | undefined)?.id) ??
            readString((v.fixture as Record<string, unknown> | undefined)?.id) ??
            String(i);
          if (!matchKey) return;
          directEntries.push({ participantKey, matchKey, cell: normalizeCell(v) });
        });
        return;
      }
      Object.entries(bucket as Record<string, unknown>).forEach(([matchKey, cellRaw]) => {
        directEntries.push({ participantKey, matchKey, cell: normalizeCell(cellRaw) });
      });
    });
  }

  // Formato: participants/users com guesses internos
  const participantBuckets = raw.participants ?? raw.users ?? raw.members;
  if (Array.isArray(participantBuckets)) {
    participantBuckets.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const v = item as Record<string, unknown>;
      const participantKey =
        readString(v.userId) ??
        readString(v.id) ??
        readString(v.memberId) ??
        readString(v.participantId) ??
        readString(v.name);
      if (!participantKey) return;
      const guessesInner = v.guesses ?? v.palpites ?? v.bets ?? v.guessesByMatchId;
      const guessesFromMatches = v.matches ?? v.fixtures ?? v.games;
      const guessesInnerAny = guessesInner ?? guessesFromMatches;
      if (!guessesInnerAny) return;
      if (Array.isArray(guessesInnerAny)) {
        guessesInnerAny.forEach((g, i) => {
          if (!g || typeof g !== 'object') return;
          const gv = g as Record<string, unknown>;
          const matchKey =
            readString(gv.matchId) ??
            readString(gv.fixtureId) ??
            readString(gv.gameId) ??
            readString(gv.id) ??
            readString((gv.match as Record<string, unknown> | undefined)?.id) ??
            readString((gv.fixture as Record<string, unknown> | undefined)?.id) ??
            String(i);
          if (!matchKey) return;
          directEntries.push({ participantKey, matchKey, cell: normalizeCell(gv) });
        });
        return;
      }
      if (typeof guessesInnerAny === 'object') {
        Object.entries(guessesInnerAny as Record<string, unknown>).forEach(([matchKey, cellRaw]) => {
          directEntries.push({ participantKey, matchKey, cell: normalizeCell(cellRaw) });
        });
      }
    });
  }

  if (directEntries.length > 0) {
    attachGuessesFromEntries(matches, directEntries);
  }
}

function hydrateFromMatchesNested(raw: Record<string, unknown>, matches: RoundMatrixMatch[]): void {
  const source = raw.matches ?? raw.fixtures ?? raw.games;
  if (!Array.isArray(source)) return;
  const entries: Array<{ participantKey: string; matchKey: string; cell: RoundMatrixGuessCell }> = [];

  source.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const v = item as Record<string, unknown>;
    const matchKey = readString(v.id) ?? readString(v.matchId) ?? String(idx + 1);
    const nested =
      v.guessesByParticipantId ??
      v.guesses ??
      v.palpites ??
      v.bets ??
      v.guessesMap ??
      v.predictions ??
      v.participantGuesses;

    if (!nested) return;
    if (Array.isArray(nested)) {
      nested.forEach((g, i) => {
        if (!g || typeof g !== 'object') return;
        const gv = g as Record<string, unknown>;
        const participantKey =
          readString(gv.participantId) ??
          readString(gv.userId) ??
          readString(gv.memberId) ??
          readString(gv.name) ??
          `p-${i + 1}`;
        entries.push({ participantKey, matchKey, cell: normalizeCell(gv) });
      });
      return;
    }
    if (typeof nested === 'object') {
      Object.entries(nested as Record<string, unknown>).forEach(([participantKey, cellRaw]) => {
        entries.push({ participantKey, matchKey, cell: normalizeCell(cellRaw) });
      });
    }
  });

  if (entries.length > 0) {
    attachGuessesFromEntries(matches, entries);
  }
}

function normalizeParticipants(raw: unknown): RoundMatrixParticipant[] {
  if (!Array.isArray(raw)) return [];
  const out: RoundMatrixParticipant[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const v = item as Record<string, unknown>;
    const id =
      readString(v.userId) ??
      readString(v.id) ??
      readString(v.memberId) ??
      readString(v.participantId) ??
      `p-${idx + 1}`;
    const name = readString(v.name) ?? readString(v.displayName) ?? readString(v.username) ?? 'Usuário';
    const rawAvatar =
      readString(v.avatarUrl) ?? readString(v.avatar) ?? readString(v.image) ?? null;
    out.push({
      id,
      name,
      avatarUrl: resolvePublicAssetUrl(rawAvatar),
      isMe: Boolean(v.isMe ?? v.me),
    });
  });
  return out;
}

function normalizeMatrixMatches(raw: unknown): RoundMatrixMatch[] {
  if (!Array.isArray(raw)) return [];
  const out: RoundMatrixMatch[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const v = item as Record<string, unknown>;
    const homeRaw = (v.homeTeam ?? v.home) as Record<string, unknown> | undefined;
    const awayRaw = (v.awayTeam ?? v.away) as Record<string, unknown> | undefined;
    if (!homeRaw || !awayRaw) return;
    const id = readString(v.id) ?? readString(v.matchId) ?? `match-${idx + 1}`;
    const kickoffAt =
      readString(v.matchDate) ??
      readString(v.kickoffAt) ??
      readString(v.date) ??
      new Date().toISOString();
    const marketObj =
      (v.market as Record<string, unknown> | undefined) ??
      (v.mercado as Record<string, unknown> | undefined);
    const marketOpen = Boolean(
      marketObj?.isOpen ??
        marketObj?.open ??
        v.marketOpen ??
        v.isOpen ??
        v.openMarket,
    );

    const guessesByParticipantId = parseGuessesBucket(
      v.guessesByParticipantId ?? v.guesses ?? v.palpites ?? v.bets,
    );

    // Tenta ler resultado de múltiplos formatos de API
    const resultRaw = (
      v.result ?? v.finalScore ?? v.placar ?? v.score ?? v.finalResult ?? v.scoreResult
    ) as Record<string, unknown> | string | undefined;

    let resultHome: number | null = null;
    let resultAway: number | null = null;

    if (resultRaw && typeof resultRaw === 'object') {
      const r = resultRaw as Record<string, unknown>;
      resultHome =
        readNumber(r.homeScore) ?? readNumber(r.home) ?? readNumber(r.golsMandante) ??
        readNumber(r.scoreHome) ?? readNumber(r.home_score) ?? readNumber(r.goals_home) ?? null;
      resultAway =
        readNumber(r.awayScore) ?? readNumber(r.away) ?? readNumber(r.golsVisitante) ??
        readNumber(r.scoreAway) ?? readNumber(r.away_score) ?? readNumber(r.goals_away) ?? null;
    } else if (typeof resultRaw === 'string') {
      // Formatos como "2-1", "2×1", "2:1", "2 1"
      const m2 = resultRaw.trim().match(/^(\d{1,2})\s*[-×x:]\s*(\d{1,2})$/i);
      if (m2) { resultHome = Number(m2[1]); resultAway = Number(m2[2]); }
    }

    // Fallback: campos diretos no objeto da partida
    if (resultHome == null) {
      resultHome =
        readNumber(v.homeScore) ?? readNumber(v.resultHome) ?? readNumber(v.homeGoals) ??
        readNumber(v.golsMandante) ?? readNumber(v.home_score) ?? null;
    }
    if (resultAway == null) {
      resultAway =
        readNumber(v.awayScore) ?? readNumber(v.resultAway) ?? readNumber(v.awayGoals) ??
        readNumber(v.golsVisitante) ?? readNumber(v.away_score) ?? null;
    }

    const result =
      resultHome != null && resultAway != null
        ? { homeScore: resultHome, awayScore: resultAway }
        : null;

    out.push({
      id,
      kickoffAt,
      home: {
        id: readString(homeRaw.id) ?? `home-${idx + 1}`,
        name: readString(homeRaw.name) ?? 'Mandante',
        shortName: readString(homeRaw.shortName) ?? undefined,
        logoUrl: resolvePublicAssetUrl(
          pickTeamLogoRaw(homeRaw as unknown as Record<string, unknown>) ?? null,
        ),
      },
      away: {
        id: readString(awayRaw.id) ?? `away-${idx + 1}`,
        name: readString(awayRaw.name) ?? 'Visitante',
        shortName: readString(awayRaw.shortName) ?? undefined,
        logoUrl: resolvePublicAssetUrl(
          pickTeamLogoRaw(awayRaw as unknown as Record<string, unknown>) ?? null,
        ),
      },
      marketOpen,
      result,
      guessesByParticipantId,
    });
  });
  return out;
}

// ---------------------------------------------------------------------------
// Real
// ---------------------------------------------------------------------------

async function getRoundReal(groupId: string, roundNumber?: number): Promise<Round> {
  const raw = await apiClient.getJson<{
    round: number;
    competitionLabel?: string;
    matches?: {
      id: string;
      matchDate?: string;
      matchTime?: string | null;
      homeTeam: { id: string; name: string; shortName?: string; logoUrl?: string | null; logo?: string | null };
      awayTeam: { id: string; name: string; shortName?: string; logoUrl?: string | null; logo?: string | null };
      result?: { homeScore: number; awayScore: number } | null;
    }[];
    guesses?: Record<string, { homeScore: number; awayScore: number; updatedAt?: string }>;
    market?: { isOpen?: boolean; deadline?: string | null };
  }>('/api/meus-palpites', {
    query: { groupId, round: roundNumber },
  });

  const matchEntries = raw.matches ?? [];
  const bets = Object.entries(raw.guesses ?? {}).map(([matchId, value]) => ({
    matchId,
    homeScore: value.homeScore,
    awayScore: value.awayScore,
    updatedAt: value.updatedAt,
  }));

  const matches = matchEntries.map((m) => {
    const kickoffAt = m.matchDate ?? new Date().toISOString();
    return {
      id: m.id,
      round: raw.round,
      kickoffAt,
      home: {
        ...m.homeTeam,
        logoUrl: resolvePublicAssetUrl(
          pickTeamLogoRaw(m.homeTeam as unknown as Record<string, unknown>) ?? null,
        ),
      },
      away: {
        ...m.awayTeam,
        logoUrl: resolvePublicAssetUrl(
          pickTeamLogoRaw(m.awayTeam as unknown as Record<string, unknown>) ?? null,
        ),
      },
      finalScore: m.result
        ? { home: m.result.homeScore, away: m.result.awayScore }
        : null,
      market: {
        isOpen: Boolean(raw.market?.isOpen),
        closesAt: raw.market?.deadline ?? kickoffAt,
      },
    };
  });

  return {
    number: raw.round,
    label: `Rodada ${raw.round}`,
    competitionName: raw.competitionLabel,
    matches,
    bets,
  };
}

async function saveGuessesReal(input: SaveGuessesInput): Promise<Round> {
  await apiClient.postJson<{ success: boolean }>('/api/meus-palpites', {
    body: {
      groupId: input.groupId,
      guesses: input.guesses,
    },
  });
  return getRoundReal(input.groupId, input.roundNumber);
}

async function getRoundMatrixReal(groupId: string, roundNumber?: number): Promise<RoundMatrix> {
  const raw = await apiClient.getJson<Record<string, unknown>>('/api/rodada/matrix', {
    query: {
      groupId,
      group: groupId,
      round: roundNumber,
      roundNumber,
      rodada: roundNumber,
    },
  });
  const participants = normalizeParticipants(raw.participants ?? raw.users ?? raw.members);
  const matches = normalizeMatrixMatches(raw.matches ?? raw.fixtures ?? raw.games);
  hydrateGuessesFromTopLevel(raw, matches);
  hydrateFromMatchesNested(raw, matches);
  return {
    round:
      readNumber(raw.round) ??
      readNumber(raw.roundNumber) ??
      readNumber(raw.rodada) ??
      roundNumber ??
      1,
    groupName: readString(raw.groupName) ?? readString(raw.group) ?? undefined,
    competitionName:
      readString(raw.competitionLabel) ??
      readString(raw.competitionName) ??
      readString(raw.championship) ??
      undefined,
    othersGuessesConcealed: Boolean(raw.othersGuessesConcealed),
    participants,
    matches,
  };
}

// ---------------------------------------------------------------------------
// Mock
// ---------------------------------------------------------------------------

function hoursFromNow(h: number): string {
  return new Date(Date.now() + h * 60 * 60 * 1000).toISOString();
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
}

function buildMockRound(number: number): Round {
  // Rodada 1: já encerrada (mercado fechado). Rodada 2: aberta (fecha em 2h).
  // Rodada 3: aberta (fecha em 26h).
  const isCurrent = number === 2;
  const closed = number < 2;
  return {
    number,
    label: `Rodada ${number}`,
    competitionId: 'mock-brasileirao',
    competitionName: 'Brasileirão (mock)',
    matches: [
      {
        id: `mock-m${number}-1`,
        round: number,
        kickoffAt: closed ? hoursAgo(24) : isCurrent ? hoursFromNow(2) : hoursFromNow(26),
        home: { id: 't-fla', name: 'Flamengo', shortName: 'FLA', logoUrl: null },
        away: { id: 't-pal', name: 'Palmeiras', shortName: 'PAL', logoUrl: null },
        finalScore: closed ? { home: 2, away: 1 } : null,
        market: {
          isOpen: !closed,
          closesAt: closed ? hoursAgo(24) : isCurrent ? hoursFromNow(2) : hoursFromNow(26),
        },
      },
      {
        id: `mock-m${number}-2`,
        round: number,
        kickoffAt: closed ? hoursAgo(22) : isCurrent ? hoursFromNow(3) : hoursFromNow(27),
        home: { id: 't-sao', name: 'São Paulo', shortName: 'SAO', logoUrl: null },
        away: { id: 't-cor', name: 'Corinthians', shortName: 'COR', logoUrl: null },
        finalScore: closed ? { home: 0, away: 0 } : null,
        market: {
          isOpen: !closed,
          closesAt: closed ? hoursAgo(22) : isCurrent ? hoursFromNow(3) : hoursFromNow(27),
        },
      },
      {
        id: `mock-m${number}-3`,
        round: number,
        kickoffAt: closed ? hoursAgo(20) : isCurrent ? hoursFromNow(5) : hoursFromNow(30),
        home: { id: 't-cru', name: 'Cruzeiro', shortName: 'CRU', logoUrl: null },
        away: { id: 't-ato', name: 'Atlético-MG', shortName: 'CAM', logoUrl: null },
        finalScore: closed ? { home: 1, away: 3 } : null,
        market: {
          isOpen: !closed,
          closesAt: closed ? hoursAgo(20) : isCurrent ? hoursFromNow(5) : hoursFromNow(30),
        },
      },
    ],
    bets: [],
  };
}

async function readMockBets(
  groupId: string,
): Promise<Record<string, { homeScore: number; awayScore: number; updatedAt: string }>> {
  try {
    const raw = await AsyncStorage.getItem(MOCK_BETS_KEY(groupId));
    if (!raw) return {};
    return JSON.parse(raw) as Record<
      string,
      { homeScore: number; awayScore: number; updatedAt: string }
    >;
  } catch {
    return {};
  }
}

async function writeMockBets(
  groupId: string,
  bets: Record<string, { homeScore: number; awayScore: number; updatedAt: string }>,
): Promise<void> {
  await AsyncStorage.setItem(MOCK_BETS_KEY(groupId), JSON.stringify(bets));
}

async function getRoundMock(groupId: string, roundNumber?: number): Promise<Round> {
  const number = roundNumber ?? 2;
  const round = buildMockRound(number);
  const stored = await readMockBets(groupId);
  round.bets = round.matches
    .map((m) => {
      const saved = stored[m.id];
      if (!saved) return null;
      return {
        matchId: m.id,
        homeScore: saved.homeScore,
        awayScore: saved.awayScore,
        updatedAt: saved.updatedAt,
      };
    })
    .filter((b): b is NonNullable<typeof b> => b !== null);
  return round;
}

async function saveGuessesMock(input: SaveGuessesInput): Promise<Round> {
  const round = buildMockRound(input.roundNumber);
  const anyClosed = round.matches.some((m) => {
    const g = input.guesses.find((x) => x.matchId === m.id);
    return g && !m.market.isOpen;
  });
  if (anyClosed) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Mercado fechado',
      body: { error: 'Uma ou mais partidas já estão com mercado fechado.' },
    });
  }
  const stored = await readMockBets(input.groupId);
  const now = new Date().toISOString();
  for (const g of input.guesses) {
    stored[g.matchId] = { homeScore: g.homeScore, awayScore: g.awayScore, updatedAt: now };
  }
  await writeMockBets(input.groupId, stored);
  return getRoundMock(input.groupId, input.roundNumber);
}

async function getRoundMatrixMock(groupId: string, roundNumber?: number): Promise<RoundMatrix> {
  const round = await getRoundMock(groupId, roundNumber);
  const participants: RoundMatrixParticipant[] = [
    { id: 'u-1', name: 'Você', isMe: true },
    { id: 'u-2', name: 'Ramon' },
    { id: 'u-3', name: 'Patrick' },
    { id: 'u-4', name: 'Mateus' },
  ];
  return {
    round: round.number,
    groupName: 'Bolão FC',
    competitionName: round.competitionName,
    othersGuessesConcealed: false,
    participants,
    matches: round.matches.map((m, idx) => {
      const guessesByParticipantId: Record<string, RoundMatrixGuessCell> = {};
      for (const p of participants) {
        const base = idx + p.id.length;
        guessesByParticipantId[p.id] = m.market.isOpen
          ? { homeScore: null, awayScore: null, locked: false }
          : { homeScore: base % 3, awayScore: (base + 1) % 3, locked: true };
      }
      return {
        id: m.id,
        kickoffAt: m.kickoffAt,
        home: m.home,
        away: m.away,
        marketOpen: m.market.isOpen,
        guessesByParticipantId,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Export público
// ---------------------------------------------------------------------------

export const betsApi = {
  getRound: (groupId: string, roundNumber?: number): Promise<Round> =>
    env.useMockAuth ? getRoundMock(groupId, roundNumber) : getRoundReal(groupId, roundNumber),
  getRoundMatrix: (groupId: string, roundNumber?: number): Promise<RoundMatrix> =>
    env.useMockAuth
      ? getRoundMatrixMock(groupId, roundNumber)
      : getRoundMatrixReal(groupId, roundNumber),
  saveGuesses: (input: SaveGuessesInput): Promise<Round> =>
    env.useMockAuth ? saveGuessesMock(input) : saveGuessesReal(input),
};

export const __betsMatrixTestUtils = {
  normalizeCell,
  parseGuessesBucket,
  normalizeParticipants,
  normalizeMatrixMatches,
  hydrateGuessesFromTopLevel,
};
