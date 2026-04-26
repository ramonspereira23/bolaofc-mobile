import { z } from 'zod';

import type { PlanOption } from './types';
import { apiClient } from '../../lib/api';
import { env } from '../../lib/env';

const planSchema = z.object({
  id: z.string(),
  name: z.string(),
  displayName: z.string(),
  tier: z.number(),
  maxGroups: z.number(),
  maxMembers: z.number(),
});

async function listReal(): Promise<PlanOption[]> {
  return apiClient.getJson<PlanOption[]>('/api/planos', {
    schema: z.array(planSchema) as unknown as import('zod').ZodType<PlanOption[]>,
  });
}

async function listMock(): Promise<PlanOption[]> {
  return [
    {
      id: 'mock-plan-free',
      name: 'free',
      displayName: 'Gratuito',
      tier: 0,
      maxGroups: 1,
      maxMembers: 8,
    },
    {
      id: 'mock-plan-pro',
      name: 'pro',
      displayName: 'Pro',
      tier: 2,
      maxGroups: 5,
      maxMembers: 50,
    },
  ];
}

export const plansApi = {
  list: (): Promise<PlanOption[]> => (env.useMockAuth ? listMock() : listReal()),
};
