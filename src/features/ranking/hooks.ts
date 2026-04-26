import { useCallback, useEffect, useRef, useState } from 'react';

import { rankingApi } from './rankingApi';
import type { Leaderboard } from './types';
import { useAuth } from '../../auth/AuthContext';
import { ApiError, getApiErrorMessage } from '../../lib/api';

/** Escopo do leaderboard. `'round'` depende do backend expor classificação por rodada. */
export type LeaderboardScope = 'general' | 'round';

export interface UseLeaderboardOptions {
  scope?: LeaderboardScope;
}

interface UseLeaderboardState {
  leaderboard: Leaderboard | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  /** `true` quando o escopo pedido não é suportado pelo backend. UI deve mostrar "Em breve". */
  notAvailable: boolean;
}

export interface UseLeaderboardResult extends UseLeaderboardState {
  refetch: () => Promise<void>;
}

/**
 * Hook que carrega o ranking do grupo informado. Se `groupId` for `null`, o
 * hook fica em estado ocioso e retorna `null`.
 *
 * Quando `options.scope === 'round'`, o modo por rodada não é suportado
 * pela API atual — o hook marca `notAvailable = true` e a tela exibe um
 * estado "Em breve" em vez de chamar o backend.
 */
export function useLeaderboard(
  groupId: string | null,
  options?: UseLeaderboardOptions,
): UseLeaderboardResult {
  const scope: LeaderboardScope = options?.scope ?? 'general';
  const { user } = useAuth();
  const [state, setState] = useState<UseLeaderboardState>({
    leaderboard: null,
    loading: false,
    refreshing: false,
    error: null,
    notAvailable: false,
  });

  const requestIdRef = useRef(0);

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!groupId) {
        setState({
          leaderboard: null,
          loading: false,
          refreshing: false,
          error: null,
          notAvailable: false,
        });
        return;
      }
      if (scope === 'round') {
        setState({
          leaderboard: null,
          loading: false,
          refreshing: false,
          error: null,
          notAvailable: true,
        });
        return;
      }
      requestIdRef.current += 1;
      const currentRequest = requestIdRef.current;
      setState((prev) => ({
        ...prev,
        loading: mode === 'initial',
        refreshing: mode === 'refresh',
        error: null,
        notAvailable: false,
      }));
      try {
        const leaderboard = await rankingApi.get(
          groupId,
          user ? { id: user.id, name: user.name } : undefined,
        );
        if (requestIdRef.current !== currentRequest) return;
        setState({
          leaderboard,
          loading: false,
          refreshing: false,
          error: null,
          notAvailable: false,
        });
      } catch (err) {
        if (requestIdRef.current !== currentRequest) return;
        const message =
          err instanceof ApiError ? getApiErrorMessage(err) : 'Erro ao carregar ranking.';
        setState({
          leaderboard: null,
          loading: false,
          refreshing: false,
          error: message,
          notAvailable: false,
        });
      }
    },
    [groupId, scope, user],
  );

  useEffect(() => {
    void load('initial');
  }, [load]);

  const refetch = useCallback(async () => {
    await load('refresh');
  }, [load]);

  return { ...state, refetch };
}
