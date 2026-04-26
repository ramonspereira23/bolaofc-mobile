/**
 * API completa para o domínio de Grupos — endpoints não-admin do backend.
 *
 * Importante:
 * - Todas as chamadas reais passam por `apiClient` (Bearer + 401/refresh).
 * - Em `env.useMockAuth`, mantemos um mock em memória para exercitar a UI.
 *   Mutations do mock persistem via `AsyncStorage`.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  CreateGroupInput,
  Group,
  GroupBySlug,
  GroupListItem,
  GroupMember,
  GroupSearchResult,
  InvitePreview,
  JoinGroupInput,
  MemberActionResult,
  GroupCompetition,
} from './types';
import { ApiError, apiClient } from '../../lib/api';
import { env } from '../../lib/env';

const MOCK_STORAGE_KEY = 'palpiteiros.groups.mock.v1';

async function listMineReal(): Promise<Group[]> {
  return apiClient.getJson<Group[]>('/api/groups');
}

async function listMineDetailedReal(): Promise<GroupListItem[]> {
  return apiClient.getJson<GroupListItem[]>('/api/groups/mine');
}

async function createReal(input: CreateGroupInput): Promise<Group> {
  return apiClient.postJson<Group>('/api/groups', { body: input });
}

async function joinByCodeReal(input: JoinGroupInput): Promise<Group> {
  return apiClient.postJson<Group>('/api/groups/join', { body: input });
}

async function joinByIdReal(groupId: string): Promise<{ success: boolean; message?: string }> {
  return apiClient.postJson<{ success: boolean; message?: string }>(
    `/api/groups/${encodeURIComponent(groupId)}/join`,
  );
}

async function leaveReal(
  groupId: string,
): Promise<{ success: boolean; message?: string; code?: string; error?: string }> {
  return apiClient.postJson(`/api/groups/${encodeURIComponent(groupId)}/leave`);
}

async function getByIdReal(id: string): Promise<Group> {
  const raw = await apiClient.getJson<Group & { isMember?: boolean }>(
    `/api/groups/${encodeURIComponent(id)}`,
  );
  return {
    ...raw,
    // `/api/groups/:id` retorna `isAdmin`/`memberCount`; normalizamos para o shape usado na UI.
    isOwner: raw.isOwner ?? raw.isAdmin ?? false,
    membersCount: raw.membersCount ?? raw.memberCount,
  };
}

async function getBySlugReal(slug: string): Promise<GroupBySlug> {
  return apiClient.getJson<GroupBySlug>(`/api/groups/slug/${encodeURIComponent(slug)}`);
}

async function searchReal(query: string): Promise<GroupSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const raw = await apiClient.getJson<GroupSearchResult[] | { groups?: GroupSearchResult[]; data?: GroupSearchResult[] }>(
    '/api/groups/search',
    { query: { q } },
  );
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray((raw as { groups?: GroupSearchResult[] }).groups)) return (raw as { groups: GroupSearchResult[] }).groups;
  if (raw && Array.isArray((raw as { data?: GroupSearchResult[] }).data)) return (raw as { data: GroupSearchResult[] }).data;
  return [];
}

async function previewInviteReal(code: string): Promise<InvitePreview> {
  const safe = code.trim().toUpperCase();
  return apiClient.getJson<InvitePreview>(`/api/groups/invite/${encodeURIComponent(safe)}`);
}

async function listMembersReal(groupId: string): Promise<GroupMember[]> {
  const raw = await apiClient.getJson<GroupMember[] | { members?: GroupMember[]; data?: GroupMember[] }>(
    `/api/groups/${encodeURIComponent(groupId)}/members`,
  );
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray((raw as { members?: GroupMember[] }).members)) return (raw as { members: GroupMember[] }).members;
  if (raw && Array.isArray((raw as { data?: GroupMember[] }).data)) return (raw as { data: GroupMember[] }).data;
  return [];
}

async function updateMemberStatusReal(
  groupId: string,
  memberUserId: string,
  status: 'approved' | 'rejected',
): Promise<MemberActionResult> {
  return apiClient.patchJson<MemberActionResult>(
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberUserId)}`,
    { body: { status } },
  );
}

async function promoteMemberReal(
  groupId: string,
  memberUserId: string,
): Promise<MemberActionResult> {
  return apiClient.patchJson<MemberActionResult>(
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberUserId)}`,
    { body: { role: 'admin' } },
  );
}

async function removeMemberReal(
  groupId: string,
  memberUserId: string,
): Promise<{ success: boolean }> {
  return apiClient.deleteJson<{ success: boolean }>(
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberUserId)}`,
  );
}

async function getGroupCompetitionsReal(groupId: string): Promise<GroupCompetition[]> {
  return apiClient.getJson<GroupCompetition[]>(
    `/api/groups/${encodeURIComponent(groupId)}/competitions`,
  );
}

async function updateGroupCompetitionsReal(
  groupId: string,
  competitionIds: string[],
): Promise<{ success: boolean }> {
  return apiClient.patchJson<{ success: boolean }>(
    `/api/groups/${encodeURIComponent(groupId)}/competitions`,
    { body: { competitionIds } },
  );
}

async function regenerateInviteCodeReal(groupId: string): Promise<{ inviteCode: string }> {
  return apiClient.postJson<{ inviteCode: string }>(
    `/api/groups/${encodeURIComponent(groupId)}/invite-code`,
  );
}

async function readMock(): Promise<Group[]> {
  try {
    const raw = await AsyncStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return seedMock();
    const parsed = JSON.parse(raw) as Group[];
    if (!Array.isArray(parsed)) return seedMock();
    return parsed;
  } catch {
    return seedMock();
  }
}

async function writeMock(list: Group[]): Promise<void> {
  await AsyncStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(list));
}

async function seedMock(): Promise<Group[]> {
  const seed: Group[] = [
    {
      id: 'mock-grp-brasileirao',
      name: 'Turma do Brasileirão',
      description: 'Grupo de exemplo criado pelo mock.',
      inviteCode: 'PALP-BR2026',
      membersCount: 12,
      isOwner: true,
      slug: 'turma-brasileirao',
      createdAt: new Date().toISOString(),
    },
  ];
  await writeMock(seed);
  return seed;
}

function randomInviteCode(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = 'PALP-';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function listMineMock(): Promise<Group[]> {
  return readMock();
}

async function listMineDetailedMock(): Promise<GroupListItem[]> {
  const groups = await readMock();
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    slug: g.slug ?? g.id,
    role: g.isOwner ? 'admin' : 'member',
    memberCount: g.membersCount ?? 1,
    approvedMemberCount: g.membersCount ?? 1,
    competitionCount: 1,
    pendingCount: 0,
    competitions: [
      {
        id: 'mock-brasileirao-2026',
        name: 'Brasileirão Série A',
        label: 'Brasileirão 2026',
        season: 2026,
      },
    ],
  }));
}

async function createMock(input: CreateGroupInput): Promise<Group> {
  if (!input.name.trim()) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Nome é obrigatório',
      body: { error: 'Nome é obrigatório' },
    });
  }
  const list = await readMock();
  const group: Group = {
    id: `mock-grp-${Date.now()}`,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    inviteCode: randomInviteCode(),
    membersCount: 1,
    isOwner: true,
    createdAt: new Date().toISOString(),
  };
  await writeMock([group, ...list]);
  return group;
}

async function joinByCodeMock(input: JoinGroupInput): Promise<Group> {
  const code = input.code.trim().toUpperCase();
  if (code.length < 4) {
    throw new ApiError({
      kind: 'client',
      status: 400,
      message: 'Código de convite inválido',
      body: { error: 'Informe um código válido' },
    });
  }
  const list = await readMock();
  const existing = list.find((g) => g.inviteCode?.toUpperCase() === code);
  if (existing) return existing;
  const joined: Group = {
    id: `mock-grp-joined-${Date.now()}`,
    name: `Grupo ${code}`,
    description: 'Grupo simulado via mock de convite.',
    inviteCode: code,
    membersCount: 5,
    isOwner: false,
    createdAt: new Date().toISOString(),
  };
  await writeMock([joined, ...list]);
  return joined;
}

async function getByIdMock(id: string): Promise<Group> {
  const list = await readMock();
  const found = list.find((g) => g.id === id);
  if (!found) {
    throw new ApiError({
      kind: 'not_found',
      status: 404,
      message: 'Grupo não encontrado',
      body: { error: 'Grupo não encontrado' },
    });
  }
  return found;
}

async function getBySlugMock(slug: string): Promise<GroupBySlug> {
  const list = await readMock();
  const found = list.find((g) => g.slug === slug);
  if (!found) {
    throw new ApiError({
      kind: 'not_found',
      status: 404,
      message: 'Grupo não encontrado',
      body: { error: 'Grupo não encontrado' },
    });
  }
  return {
    id: found.id,
    name: found.name,
    slug: found.slug ?? slug,
    description: found.description ?? null,
    inviteCode: found.inviteCode ?? null,
    createdAt: found.createdAt ?? new Date().toISOString(),
    isAdmin: found.isOwner === true,
    isMember: true,
    memberCount: found.membersCount ?? 1,
    approvedMemberCount: found.membersCount ?? 1,
    competitions: [],
  };
}

async function searchMock(query: string): Promise<GroupSearchResult[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const list = await readMock();
  return list
    .filter((g) => g.name.toLowerCase().includes(q) || (g.slug ?? '').toLowerCase().includes(q))
    .map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug ?? g.id,
      description: g.description ?? null,
      memberCount: g.membersCount ?? 1,
      status: 'approved' as const,
      role: g.isOwner ? ('admin' as const) : ('member' as const),
    }));
}

async function previewInviteMock(code: string): Promise<InvitePreview> {
  const list = await readMock();
  const found = list.find((g) => g.inviteCode?.toUpperCase() === code.trim().toUpperCase());
  if (!found) {
    throw new ApiError({
      kind: 'not_found',
      status: 404,
      message: 'Grupo não encontrado',
      body: { error: 'Código inválido' },
    });
  }
  return {
    id: found.id,
    name: found.name,
    slug: found.slug ?? found.id,
    description: found.description ?? null,
    memberCount: found.membersCount ?? 1,
  };
}

async function leaveMock(groupId: string): Promise<{ success: boolean }> {
  const list = await readMock();
  await writeMock(list.filter((g) => g.id !== groupId));
  return { success: true };
}

async function listMembersMock(_groupId: string): Promise<GroupMember[]> {
  return [];
}

async function updateMemberStatusMock(): Promise<MemberActionResult> {
  return { success: true, status: 'approved', message: 'Ok (mock)' };
}

async function promoteMemberMock(): Promise<MemberActionResult> {
  return { success: true, message: 'Ok (mock)' };
}

async function removeMemberMock(): Promise<{ success: boolean }> {
  return { success: true };
}

async function getGroupCompetitionsMock(): Promise<GroupCompetition[]> {
  return [];
}

async function updateGroupCompetitionsMock(): Promise<{ success: boolean }> {
  return { success: true };
}

async function regenerateInviteCodeMock(): Promise<{ inviteCode: string }> {
  return { inviteCode: randomInviteCode() };
}

export const groupsApi = {
  listMine: (): Promise<Group[]> => (env.useMockAuth ? listMineMock() : listMineReal()),
  listMineDetailed: (): Promise<GroupListItem[]> =>
    env.useMockAuth ? listMineDetailedMock() : listMineDetailedReal(),
  create: (input: CreateGroupInput): Promise<Group> =>
    env.useMockAuth ? createMock(input) : createReal(input),
  join: (input: JoinGroupInput): Promise<Group> =>
    env.useMockAuth ? joinByCodeMock(input) : joinByCodeReal(input),
  requestJoinById: (groupId: string): Promise<{ success: boolean; message?: string }> =>
    env.useMockAuth
      ? Promise.resolve({ success: true, message: 'Solicitação enviada (mock)' })
      : joinByIdReal(groupId),
  leave: (
    groupId: string,
  ): Promise<{ success: boolean; message?: string; code?: string; error?: string }> =>
    env.useMockAuth ? leaveMock(groupId) : leaveReal(groupId),
  getById: (id: string): Promise<Group> => (env.useMockAuth ? getByIdMock(id) : getByIdReal(id)),
  getBySlug: (slug: string): Promise<GroupBySlug> =>
    env.useMockAuth ? getBySlugMock(slug) : getBySlugReal(slug),
  search: (q: string): Promise<GroupSearchResult[]> =>
    env.useMockAuth ? searchMock(q) : searchReal(q),
  previewInvite: (code: string): Promise<InvitePreview> =>
    env.useMockAuth ? previewInviteMock(code) : previewInviteReal(code),
  listMembers: (groupId: string): Promise<GroupMember[]> =>
    env.useMockAuth ? listMembersMock(groupId) : listMembersReal(groupId),
  updateMemberStatus: (
    groupId: string,
    memberUserId: string,
    status: 'approved' | 'rejected',
  ): Promise<MemberActionResult> =>
    env.useMockAuth
      ? updateMemberStatusMock()
      : updateMemberStatusReal(groupId, memberUserId, status),
  promoteMember: (groupId: string, memberUserId: string): Promise<MemberActionResult> =>
    env.useMockAuth ? promoteMemberMock() : promoteMemberReal(groupId, memberUserId),
  removeMember: (groupId: string, memberUserId: string): Promise<{ success: boolean }> =>
    env.useMockAuth ? removeMemberMock() : removeMemberReal(groupId, memberUserId),
  getGroupCompetitions: (groupId: string): Promise<GroupCompetition[]> =>
    env.useMockAuth ? getGroupCompetitionsMock() : getGroupCompetitionsReal(groupId),
  updateGroupCompetitions: (
    groupId: string,
    competitionIds: string[],
  ): Promise<{ success: boolean }> =>
    env.useMockAuth
      ? updateGroupCompetitionsMock()
      : updateGroupCompetitionsReal(groupId, competitionIds),
  regenerateInviteCode: (groupId: string): Promise<{ inviteCode: string }> =>
    env.useMockAuth ? regenerateInviteCodeMock() : regenerateInviteCodeReal(groupId),
};
