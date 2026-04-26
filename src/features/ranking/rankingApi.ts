/**
 * API do ranking (leaderboard) do grupo ativo.
 *
 * Contrato conceitual (ver `docs/ENDPOINTS-BACKEND.md` / `docs/BLOQUEIOS-BACKEND.md`):
 * - `GET /api/leaderboard?groupId=…` → retorna lista de entradas ordenadas.
 *
 * Quando `env.useMockAuth` está ativo, geramos um leaderboard estável a partir
 * do `groupId` + nome do usuário autenticado para permitir desenvolver a UI sem
 * backend pronto.
 */

import type { Leaderboard, LeaderboardEntry } from './types';
import { apiClient } from '../../lib/api';
import { env } from '../../lib/env';
import { resolvePublicAssetUrl } from '../../lib/url/resolvePublicAssetUrl';

interface LeaderboardApiResponse {
  groupId?: string;
  groupName?: string;
  competitionId?: string;
  competitionLabel?: string;
  competitionName?: string;
  updatedAt?: string;
  computedAt?: string;
  leaderboard?: (Partial<LeaderboardEntry> & {
    userId?: string;
    id?: string;
    name?: string;
    image?: string | null;
    avatarUrl?: string | null;
    photo?: string | null;
    totalPoints?: number;
    points?: number;
  })[];
  entries?: (Partial<LeaderboardEntry> & {
    userId?: string;
    id?: string;
    name?: string;
    image?: string | null;
    avatarUrl?: string | null;
    photo?: string | null;
    totalPoints?: number;
    points?: number;
    previousPosition?: number;
    rankDelta?: number;
    positionDelta?: number;
  })[];
}

function parseRankDelta(
  e: Partial<LeaderboardEntry> & {
    previousPosition?: number;
    rankDelta?: number;
    positionDelta?: number;
  },
  position: number,
): number | undefined {
  if (typeof e.rankDelta === 'number' && Number.isFinite(e.rankDelta)) return e.rankDelta;
  if (typeof e.positionDelta === 'number' && Number.isFinite(e.positionDelta)) return e.positionDelta;
  if (typeof e.previousPosition === 'number' && Number.isFinite(e.previousPosition)) {
    return e.previousPosition - position;
  }
  return undefined;
}

async function getLeaderboardReal(groupId: string): Promise<Leaderboard> {
  const raw = await apiClient.getJson<LeaderboardApiResponse>('/api/leaderboard', {
    query: { groupId },
  });
  const source = raw.entries ?? raw.leaderboard ?? [];
  const entries: LeaderboardEntry[] = source.map((e, index) => {
    const position = Number(e.position ?? index + 1);
    const rawAvatar =
      (typeof e.image === 'string' && e.image) ||
      (typeof e.avatarUrl === 'string' && e.avatarUrl) ||
      (typeof e.photo === 'string' && e.photo) ||
      null;
    return {
      userId: String(e.userId ?? e.id ?? index),
      name: String(e.name ?? 'Usuário'),
      avatarUrl: resolvePublicAssetUrl(rawAvatar),
      points: Number(e.points ?? e.totalPoints ?? 0),
      position,
      betsCount: typeof e.betsCount === 'number' ? e.betsCount : undefined,
      exactHits: typeof e.exactHits === 'number' ? e.exactHits : undefined,
      rankDelta: parseRankDelta(e, position),
      isMe: Boolean(e.isMe),
    };
  });
  return {
    groupId: String(raw.groupId ?? groupId),
    groupName: raw.groupName,
    competitionId: raw.competitionId,
    competitionName: raw.competitionName ?? raw.competitionLabel,
    entries,
    updatedAt: raw.updatedAt ?? raw.computedAt,
  };
}

// ---------------------------------------------------------------------------
// Mock determinístico por groupId
// ---------------------------------------------------------------------------

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const MOCK_NAMES = [
  'Ana Costa',
  'Bruno Lima',
  'Carla Mendes',
  'Diego Rocha',
  'Fernanda Dias',
  'Gustavo Almeida',
  'Helena Prado',
  'Igor Ramos',
];

async function getLeaderboardMock(
  groupId: string,
  me?: { id: string; name: string },
): Promise<Leaderboard> {
  const base = hash(groupId);
  const rawEntries: { userId: string; name: string; points: number; betsCount: number }[] =
    MOCK_NAMES.map((name, idx) => ({
      userId: `mock-user-${idx}-${groupId}`,
      name,
      points: 10 + ((base >> (idx % 8)) % 45),
      betsCount: 4 + ((base >> idx) % 5),
    }));

  if (me) {
    rawEntries.push({
      userId: me.id,
      name: me.name,
      points: 20 + (base % 20),
      betsCount: 6,
    });
  }

  const sorted = [...rawEntries].sort((a, b) => b.points - a.points);
  const entries: LeaderboardEntry[] = sorted.map((e, idx) => ({
    userId: e.userId,
    name: e.name,
    /** Mock: avatares determinísticos (Dicebear) para desenvolvimento sem backend. */
    avatarUrl: resolvePublicAssetUrl(
      `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(e.userId)}&size=128`,
    ),
    points: e.points,
    position: idx + 1,
    betsCount: e.betsCount,
    /** Mock: tendência estável por usuário/grupo (UI do spec). */
    rankDelta: ((base + idx * 13 + e.userId.length * 3) % 5) - 2,
    isMe: me ? e.userId === me.id : false,
  }));

  return {
    groupId,
    groupName: undefined,
    competitionId: 'mock-brasileirao',
    competitionName: 'Brasileirão (mock)',
    entries,
    updatedAt: new Date().toISOString(),
  };
}

export const rankingApi = {
  get: (groupId: string, me?: { id: string; name: string }): Promise<Leaderboard> =>
    env.useMockAuth ? getLeaderboardMock(groupId, me) : getLeaderboardReal(groupId),
};
