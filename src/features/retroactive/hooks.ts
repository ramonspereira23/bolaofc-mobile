import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';

import { retroactiveApi } from './retroactiveApi';
import type {
  PendingRetroactiveForGroup,
  PendingRetroactiveSummary,
  RespondRetroactiveInput,
} from './types';
import { getApiErrorMessage, isApiError } from '../../lib/api';

interface State<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function errorMessage(err: unknown): string {
  if (isApiError(err)) return getApiErrorMessage(err);
  if (err instanceof Error) return err.message;
  return 'Erro inesperado';
}

export interface UsePendingRetroactiveSummaryResult extends State<PendingRetroactiveSummary> {
  refetch: () => Promise<void>;
}

export function usePendingRetroactiveSummary(): UsePendingRetroactiveSummaryResult {
  const [state, setState] = useState<State<PendingRetroactiveSummary>>({
    data: null,
    loading: true,
    error: null,
  });
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await retroactiveApi.getMineSummary();
      if (!mountedRef.current) return;
      setState({ data, loading: false, error: null });
    } catch (err) {
      if (!mountedRef.current) return;
      setState({ data: null, loading: false, error: errorMessage(err) });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void load();
      return () => {
        mountedRef.current = false;
      };
    }, [load]),
  );

  return { ...state, refetch: load };
}

export interface UsePendingRetroactiveForGroupResult extends State<PendingRetroactiveForGroup> {
  refetch: () => Promise<void>;
  respond: (
    input: Omit<RespondRetroactiveInput, 'groupId'>,
  ) => Promise<void>;
  responding: boolean;
}

export function usePendingRetroactiveForGroup(
  groupId: string | null,
): UsePendingRetroactiveForGroupResult {
  const [state, setState] = useState<State<PendingRetroactiveForGroup>>({
    data: null,
    loading: Boolean(groupId),
    error: null,
  });
  const [responding, setResponding] = useState(false);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    if (!groupId) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await retroactiveApi.getForGroup(groupId);
      if (!mountedRef.current) return;
      setState({ data, loading: false, error: null });
    } catch (err) {
      if (!mountedRef.current) return;
      setState({ data: null, loading: false, error: errorMessage(err) });
    }
  }, [groupId]);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  const respond = useCallback(
    async (input: Omit<RespondRetroactiveInput, 'groupId'>) => {
      if (!groupId) return;
      setResponding(true);
      try {
        await retroactiveApi.respond({ ...input, groupId });
        await load();
      } finally {
        setResponding(false);
      }
    },
    [groupId, load],
  );

  return { ...state, refetch: load, respond, responding };
}
