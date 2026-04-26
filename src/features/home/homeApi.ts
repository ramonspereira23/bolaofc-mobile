/**
 * API wrapper para endpoints de Home (`/api/home/stats`).
 *
 * Segue o padrão das demais features: usa `apiClient`, valida mínimo com `zod`
 * apenas onde trazer segurança extra. Quando `env.useMockAuth` está `true`
 * (`EXPO_PUBLIC_USE_MOCK_AUTH=true`), **não** há chamada HTTP:
 * retorna `getStatsMock` com KPIs fixos (ex.: 3º lugar, 42 pts, 58%) — útil só
 * para UI sem backend.
 */

import { z } from 'zod';

import type { HomeStats } from './types';
import { apiClient } from '../../lib/api';
import { env } from '../../lib/env';
import { pickTeamLogoRaw } from '../../lib/url/pickTeamLogoRaw';
import { resolvePublicAssetUrl } from '../../lib/url/resolvePublicAssetUrl';

const teamSchema = z
  .object({
    name: z.string(),
    shortName: z.string().nullable().optional().default(''),
    logoUrl: z.string().nullable().optional(),
  })
  .passthrough();

const topMatchSchema = z.object({
  id: z.string(),
  homeTeam: teamSchema,
  awayTeam: teamSchema,
  matchDate: z.string(),
  matchTime: z.string().nullable().optional(),
  guess: z
    .object({
      homeScore: z.number(),
      awayScore: z.number(),
    })
    .nullable()
    .optional(),
});

const currentRoundSchema = z
  .object({
    round: z.number(),
    deadline: z.string().nullable(),
    serverNow: z.string(),
    marketIsOpen: z.boolean(),
    topMatches: z.array(topMatchSchema).default([]),
  })
  .nullable();

const kpisSchema = z
  .object({
    position: z.number(),
    totalPoints: z.number(),
    avgPerRound: z.number(),
    variation: z.string(),
    variationDelta: z.number(),
    aproveitamento: z.number(),
    correctCount: z.number(),
    totalPlayed: z.number(),
  })
  .nullable();

const highlightsSchema = z
  .object({
    mito: z
      .object({
        name: z.string(),
        image: z.string().nullable(),
        points: z.number(),
      })
      .nullable(),
    zebra: z
      .object({
        name: z.string(),
        image: z.string().nullable(),
        points: z.number(),
      })
      .nullable(),
    partidaMaisAcertada: z
      .object({
        homeName: z.string(),
        awayName: z.string(),
        result: z.string(),
        pctAcerto: z.number(),
      })
      .nullable(),
  })
  .nullable();

const homeStatsSchema = z.object({
  kpis: kpisSchema,
  currentRound: currentRoundSchema,
  totalRounds: z.number().optional(),
  highlights: highlightsSchema,
});

export interface HomeStatsParams {
  /** Filtra o contexto para um grupo específico; recomendado. */
  groupId?: string | null;
  /** Força uma competição específica dentro do grupo. */
  competitionId?: string | null;
}

async function getStatsReal(params: HomeStatsParams): Promise<HomeStats> {
  const { groupId, competitionId } = params;
  const data = await apiClient.getJson<HomeStats>('/api/home/stats', {
    query: {
      groupId: groupId ?? undefined,
      competitionId: competitionId ?? undefined,
    },
    schema: homeStatsSchema as unknown as import('zod').ZodType<HomeStats>,
  });
  return {
    ...data,
    currentRound: data.currentRound
      ? {
          ...data.currentRound,
          topMatches: data.currentRound.topMatches.map((m) => ({
            ...m,
            homeTeam: {
              ...m.homeTeam,
              logoUrl: resolvePublicAssetUrl(
                pickTeamLogoRaw(m.homeTeam as unknown as Record<string, unknown>) ?? null,
              ),
            },
            awayTeam: {
              ...m.awayTeam,
              logoUrl: resolvePublicAssetUrl(
                pickTeamLogoRaw(m.awayTeam as unknown as Record<string, unknown>) ?? null,
              ),
            },
          })),
        }
      : null,
  };
}

async function getStatsMock(_params: HomeStatsParams): Promise<HomeStats> {
  const now = new Date();
  return {
    kpis: {
      position: 3,
      totalPoints: 42,
      avgPerRound: 7,
      variation: 'UP',
      variationDelta: 2,
      aproveitamento: 0.58,
      correctCount: 11,
      totalPlayed: 19,
    },
    currentRound: {
      round: 7,
      deadline: new Date(now.getTime() + 3600_000).toISOString(),
      serverNow: now.toISOString(),
      marketIsOpen: true,
      topMatches: [],
    },
    totalRounds: 38,
    highlights: {
      mito: { name: 'Mock Mito', image: null, points: 12 },
      zebra: { name: 'Mock Zebra', image: null, points: 0 },
      partidaMaisAcertada: null,
    },
  };
}

export const homeApi = {
  getStats: (params: HomeStatsParams = {}): Promise<HomeStats> =>
    env.useMockAuth ? getStatsMock(params) : getStatsReal(params),
};
