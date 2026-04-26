import type {
  PendingRetroactiveForGroup,
  PendingRetroactiveSummary,
  RespondRetroactiveInput,
  RespondRetroactiveResult,
} from './types';
import { apiClient } from '../../lib/api';
import { env } from '../../lib/env';

async function getMineSummaryReal(): Promise<PendingRetroactiveSummary> {
  return apiClient.getJson<PendingRetroactiveSummary>('/api/me/pending-retroactive');
}

async function getForGroupReal(groupId: string): Promise<PendingRetroactiveForGroup> {
  return apiClient.getJson<PendingRetroactiveForGroup>(
    `/api/groups/${encodeURIComponent(groupId)}/retroactive-guesses/pending`,
  );
}

async function respondReal(input: RespondRetroactiveInput): Promise<RespondRetroactiveResult> {
  return apiClient.postJson<RespondRetroactiveResult>(
    `/api/groups/${encodeURIComponent(input.groupId)}/retroactive-guesses/respond`,
    {
      body: {
        roundId: input.roundId,
        action: input.action,
        reason: input.reason,
      },
    },
  );
}

async function getMineSummaryMock(): Promise<PendingRetroactiveSummary> {
  return { totalPending: 0, groups: [] };
}

async function getForGroupMock(_groupId: string): Promise<PendingRetroactiveForGroup> {
  return { pendingCount: 0, rounds: [] };
}

async function respondMock(): Promise<RespondRetroactiveResult> {
  return { success: true, message: 'Ok (mock)' };
}

export const retroactiveApi = {
  getMineSummary: (): Promise<PendingRetroactiveSummary> =>
    env.useMockAuth ? getMineSummaryMock() : getMineSummaryReal(),
  getForGroup: (groupId: string): Promise<PendingRetroactiveForGroup> =>
    env.useMockAuth ? getForGroupMock(groupId) : getForGroupReal(groupId),
  respond: (input: RespondRetroactiveInput): Promise<RespondRetroactiveResult> =>
    env.useMockAuth ? respondMock() : respondReal(input),
};
