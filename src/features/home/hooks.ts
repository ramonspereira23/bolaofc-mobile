import { useCallback, useEffect, useRef, useState } from 'react';

import { homeApi, type HomeStatsParams } from './homeApi';
import type { HomeStats } from './types';
import { getApiErrorMessage, isApiError } from '../../lib/api';

interface State {
  data: HomeStats | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

export interface UseHomeStatsResult extends State {
  refetch: () => Promise<void>;
}

/**
 * Carrega KPIs da Home no contexto de um grupo.
 * Quando `groupId` está ausente, não consulta API e retorna estado vazio.
 */
export function useHomeStats(params: HomeStatsParams = {}): UseHomeStatsResult {
  const [state, setState] = useState<State>({
    data: null,
    loading: true,
    refreshing: false,
    error: null,
  });
  const requestId = useRef(0);
  const hasGroupContext = Boolean(params.groupId);

  const paramsKey = JSON.stringify(params);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!hasGroupContext) {
        setState({ data: null, loading: false, refreshing: false, error: null });
        return;
      }
      requestId.current += 1;
      const current = requestId.current;
      setState((prev) => ({
        ...prev,
        loading: mode === 'initial',
        refreshing: mode === 'refresh',
        error: null,
      }));
      try {
        const data = await homeApi.getStats(params);
        if (requestId.current !== current) return;
        setState({ data, loading: false, refreshing: false, error: null });
      } catch (err) {
        if (requestId.current !== current) return;
        const message = isApiError(err)
          ? getApiErrorMessage(err)
          : 'Não foi possível carregar a Home.';
        setState({ data: null, loading: false, refreshing: false, error: message });
      }
    },
    // `params` participa via `paramsKey`; ignorar eslint aqui mantém a semântica
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasGroupContext, paramsKey],
  );

  useEffect(() => {
    void load('initial');
  }, [load]);

  const refetch = useCallback(async () => {
    await load('refresh');
  }, [load]);

  return { ...state, refetch };
}
