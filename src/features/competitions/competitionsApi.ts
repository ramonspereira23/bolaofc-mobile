import { z } from 'zod';

import type { CompetitionMatchCountMap, CompetitionOption } from './types';
import { apiClient } from '../../lib/api';
import { env } from '../../lib/env';

const competitionSchema = z.object({
  id: z.string(),
  label: z.string(),
  name: z.string(),
  season: z.number(),
  isActive: z.boolean().optional(),
});

const matchCountsSchema = z.object({
  counts: z.record(z.string(), z.number()),
});

async function listReal(): Promise<CompetitionOption[]> {
  return apiClient.getJson<CompetitionOption[]>('/api/competitions', {
    schema: z.array(competitionSchema) as unknown as import('zod').ZodType<CompetitionOption[]>,
  });
}

async function matchCountsReal(ids: string[]): Promise<CompetitionMatchCountMap> {
  if (ids.length === 0) return {};
  const safeIds = ids.slice(0, 20).join(',');
  const { counts } = await apiClient.getJson<{ counts: CompetitionMatchCountMap }>(
    '/api/competitions/match-counts',
    {
      query: { ids: safeIds },
      schema: matchCountsSchema as unknown as import('zod').ZodType<{
        counts: CompetitionMatchCountMap;
      }>,
    },
  );
  return counts;
}

async function listMock(): Promise<CompetitionOption[]> {
  return [
    {
      id: 'mock-brasileirao-2026',
      name: 'Brasileirão Série A',
      label: 'Brasileirão 2026',
      season: 2026,
      isActive: true,
    },
  ];
}

async function matchCountsMock(ids: string[]): Promise<CompetitionMatchCountMap> {
  const counts: CompetitionMatchCountMap = {};
  for (const id of ids) counts[id] = 0;
  return counts;
}

export const competitionsApi = {
  list: (): Promise<CompetitionOption[]> => (env.useMockAuth ? listMock() : listReal()),
  matchCounts: (ids: string[]): Promise<CompetitionMatchCountMap> =>
    env.useMockAuth ? matchCountsMock(ids) : matchCountsReal(ids),
};
