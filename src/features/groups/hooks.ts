import { useCallback, useEffect, useRef, useState } from 'react';

import { readActiveGroupId, writeActiveGroupId } from './activeGroupStorage';
import { groupsApi } from './groupsApi';
import type {
  CreateGroupInput,
  Group,
  GroupListItem,
  GroupMember,
  GroupSearchResult,
  JoinGroupInput,
} from './types';
import { useAuth } from '../../auth';
import { track } from '../../lib/analytics';
import { getApiErrorMessage, isApiError } from '../../lib/api';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function toErrorMessage(err: unknown): string {
  if (isApiError(err)) return getApiErrorMessage(err);
  if (err instanceof Error) return err.message;
  return 'Ocorreu um erro inesperado.';
}

export interface UseMyGroupsResult extends AsyncState<Group[]> {
  /** Dispara um refetch silencioso. */
  refetch: () => Promise<void>;
  /** Mantém a lista atualizada após uma mutação externa. */
  upsertLocal: (group: Group) => void;
}

export function useMyGroups(): UseMyGroupsResult {
  const [state, setState] = useState<AsyncState<Group[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const groups = await groupsApi.listMine();
      if (!mountedRef.current) return;
      setState({ data: groups, loading: false, error: null });
    } catch (err) {
      if (!mountedRef.current) return;
      setState({ data: null, loading: false, error: toErrorMessage(err) });
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  const upsertLocal = useCallback((group: Group) => {
    setState((prev) => {
      const list = Array.isArray(prev.data) ? prev.data : [];
      const idx = list.findIndex((g) => g.id === group.id);
      const next = idx >= 0 ? [...list] : [group, ...list];
      if (idx >= 0) next[idx] = { ...next[idx], ...group };
      return { ...prev, data: next };
    });
  }, []);

  return { ...state, refetch: load, upsertLocal };
}

export interface UseMutationResult<Input, Output> {
  run: (input: Input) => Promise<Output>;
  loading: boolean;
  error: string | null;
  reset: () => void;
}

function useMutation<Input, Output>(
  fn: (input: Input) => Promise<Output>,
): UseMutationResult<Input, Output> {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (input: Input) => {
      setLoading(true);
      setError(null);
      try {
        const out = await fn(input);
        return out;
      } catch (err) {
        const message = toErrorMessage(err);
        setError(message);
        throw err instanceof Error ? err : new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [fn],
  );

  const reset = useCallback(() => {
    setError(null);
    setLoading(false);
  }, []);

  return { run, loading, error, reset };
}

export function useCreateGroup() {
  return useMutation<CreateGroupInput, Group>(async (input) => {
    const group = await groupsApi.create(input);
    track('group_created', { groupId: group.id });
    return group;
  });
}

export function useJoinGroup() {
  return useMutation<JoinGroupInput, Group>(async (input) => {
    const group = await groupsApi.join(input);
    track('group_joined', { groupId: group.id, via: 'code' });
    return group;
  });
}

export function useLeaveGroup() {
  return useMutation<
    string,
    { success: boolean; message?: string; code?: string; error?: string }
  >(async (groupId) => {
    const result = await groupsApi.leave(groupId);
    track('group_left', { groupId });
    return result;
  });
}

export interface UseMyGroupsDetailedResult extends AsyncState<GroupListItem[]> {
  refetch: () => Promise<void>;
}

export function useMyGroupsDetailed(): UseMyGroupsDetailedResult {
  const [state, setState] = useState<AsyncState<GroupListItem[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await groupsApi.listMineDetailed();
      if (!mountedRef.current) return;
      setState({ data, loading: false, error: null });
    } catch (err) {
      if (!mountedRef.current) return;
      setState({ data: null, loading: false, error: toErrorMessage(err) });
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  return { ...state, refetch: load };
}

export interface UseSearchGroupsResult {
  results: GroupSearchResult[];
  loading: boolean;
  error: string | null;
  search: (query: string) => Promise<void>;
  reset: () => void;
}

export function useSearchGroups(): UseSearchGroupsResult {
  const [results, setResults] = useState<GroupSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const search = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    requestIdRef.current += 1;
    const currentRequest = requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await groupsApi.search(trimmed);
      if (requestIdRef.current !== currentRequest) return;
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      if (requestIdRef.current !== currentRequest) return;
      setError(toErrorMessage(err));
    } finally {
      if (requestIdRef.current === currentRequest) setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setResults([]);
    setError(null);
    setLoading(false);
  }, []);

  return { results, loading, error, search, reset };
}

export interface UseGroupMembersResult extends AsyncState<GroupMember[]> {
  refetch: () => Promise<void>;
}

export function useGroupMembers(groupId: string | null): UseGroupMembersResult {
  const [state, setState] = useState<AsyncState<GroupMember[]>>({
    data: null,
    loading: Boolean(groupId),
    error: null,
  });
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!groupId) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await groupsApi.listMembers(groupId);
      if (!mountedRef.current) return;
      setState({ data, loading: false, error: null });
    } catch (err) {
      if (!mountedRef.current) return;
      setState({ data: null, loading: false, error: toErrorMessage(err) });
    }
  }, [groupId]);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  return { ...state, refetch: load };
}

export interface UseActiveGroup {
  activeGroupId: string | null;
  setActiveGroup: (id: string | null) => Promise<void>;
  loading: boolean;
}

type ActiveGroupSnapshot = { activeGroupId: string | null; loading: boolean };

const activeGroupSubscribers = new Set<(snapshot: ActiveGroupSnapshot) => void>();
let sharedActiveGroupId: string | null = null;
let sharedActiveGroupHydrated = false;
let hydratePromise: Promise<void> | null = null;
let sharedUserIdForActiveGroup: string | null = null;

function notifyActiveGroupSubscribers(): void {
  const snapshot: ActiveGroupSnapshot = {
    activeGroupId: sharedActiveGroupId,
    loading: !sharedActiveGroupHydrated,
  };
  for (const callback of activeGroupSubscribers) {
    callback(snapshot);
  }
}

async function ensureActiveGroupHydrated(userId: string | null): Promise<void> {
  if (sharedActiveGroupHydrated && sharedUserIdForActiveGroup === userId) return;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    sharedActiveGroupHydrated = false;
    notifyActiveGroupSubscribers();
    sharedActiveGroupId = await readActiveGroupId(userId);
    sharedUserIdForActiveGroup = userId;
    sharedActiveGroupHydrated = true;
    notifyActiveGroupSubscribers();
    hydratePromise = null;
  })();

  return hydratePromise;
}

export function useActiveGroup(): UseActiveGroup {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [activeGroupId, setState] = useState<string | null>(sharedActiveGroupId);
  const [loading, setLoading] = useState(!sharedActiveGroupHydrated);

  useEffect(() => {
    const onSnapshot = (snapshot: ActiveGroupSnapshot) => {
      setState(snapshot.activeGroupId);
      setLoading(snapshot.loading);
    };
    activeGroupSubscribers.add(onSnapshot);
    void ensureActiveGroupHydrated(userId);

    return () => {
      activeGroupSubscribers.delete(onSnapshot);
    };
  }, [userId]);

  const setActiveGroup = useCallback(async (id: string | null) => {
    sharedActiveGroupId = id;
    sharedUserIdForActiveGroup = userId;
    sharedActiveGroupHydrated = true;
    notifyActiveGroupSubscribers();
    await writeActiveGroupId(id, userId);
    if (id) track('group_switched', { groupId: id });
  }, [userId]);

  return { activeGroupId, setActiveGroup, loading };
}
