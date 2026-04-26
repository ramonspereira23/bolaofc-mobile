import { useCallback, useEffect, useState } from 'react';

import { betsApi } from './betsApi';
import type { Round, RoundMatrix, SaveGuessesInput } from './types';
import { getApiErrorMessage, isApiError } from '../../lib/api';

function toErrorMessage(err: unknown): string {
  if (isApiError(err)) return getApiErrorMessage(err);
  if (err instanceof Error) return err.message;
  return 'Ocorreu um erro inesperado.';
}

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export interface UseRoundResult extends AsyncState<Round> {
  refetch: () => Promise<void>;
  setRoundNumber: (n: number) => void;
  roundNumber: number | undefined;
}

export interface UseRoundMatrixResult extends AsyncState<RoundMatrix> {
  refetch: () => Promise<void>;
  setRoundNumber: (n: number) => void;
  roundNumber: number | undefined;
}

export function useRound(groupId: string | null | undefined, initial?: number): UseRoundResult {
  const [state, setState] = useState<AsyncState<Round>>({
    data: null,
    loading: Boolean(groupId),
    error: null,
  });
  const [roundNumber, setRoundNumber] = useState<number | undefined>(initial);

  const load = useCallback(
    async (rn: number | undefined) => {
      if (!groupId) {
        setState({ data: null, loading: false, error: null });
        return;
      }
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const round = await betsApi.getRound(groupId, rn);
        setState({ data: round, loading: false, error: null });
      } catch (err) {
        setState({ data: null, loading: false, error: toErrorMessage(err) });
      }
    },
    [groupId],
  );

  useEffect(() => {
    load(roundNumber);
  }, [load, roundNumber]);

  return {
    ...state,
    refetch: () => load(roundNumber),
    roundNumber: state.data?.number ?? roundNumber,
    setRoundNumber,
  };
}

export function useRoundMatrix(
  groupId: string | null | undefined,
  initial?: number,
): UseRoundMatrixResult {
  const [state, setState] = useState<AsyncState<RoundMatrix>>({
    data: null,
    loading: Boolean(groupId),
    error: null,
  });
  const [roundNumber, setRoundNumber] = useState<number | undefined>(initial);

  const load = useCallback(
    async (rn: number | undefined) => {
      if (!groupId) {
        setState({ data: null, loading: false, error: null });
        return;
      }
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const matrix = await betsApi.getRoundMatrix(groupId, rn);
        setState({ data: matrix, loading: false, error: null });
      } catch (err) {
        setState({ data: null, loading: false, error: toErrorMessage(err) });
      }
    },
    [groupId],
  );

  useEffect(() => {
    load(roundNumber);
  }, [load, roundNumber]);

  return {
    ...state,
    refetch: () => load(roundNumber),
    roundNumber: state.data?.round ?? roundNumber,
    setRoundNumber,
  };
}

export interface UseSaveGuessesResult {
  save: (input: SaveGuessesInput) => Promise<Round>;
  saving: boolean;
  error: string | null;
  success: boolean;
  reset: () => void;
}

export function useSaveGuesses(): UseSaveGuessesResult {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const save = useCallback(async (input: SaveGuessesInput) => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const round = await betsApi.saveGuesses(input);
      setSuccess(true);
      return round;
    } catch (err) {
      const message = toErrorMessage(err);
      setError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setSaving(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setSuccess(false);
  }, []);

  return { save, saving, error, success, reset };
}
