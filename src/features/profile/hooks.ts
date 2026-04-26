import { useCallback, useState } from 'react';

import { profileApi } from './profileApi';
import type { ChangePasswordInput, UpdateProfileInput } from './types';
import { ApiError, getApiErrorMessage } from '../../lib/api';

interface MutationState {
  loading: boolean;
  error: string | null;
  success: boolean;
}

const INITIAL: MutationState = { loading: false, error: null, success: false };

export interface UseUpdateProfileResult extends MutationState {
  mutate: (input: UpdateProfileInput) => Promise<{ name: string; image?: string | null; phone?: string | null; cpf?: string | null } | null>;
  reset: () => void;
}

export function useUpdateProfile(): UseUpdateProfileResult {
  const [state, setState] = useState<MutationState>(INITIAL);

  const mutate = useCallback(async (input: UpdateProfileInput) => {
    setState({ loading: true, error: null, success: false });
    try {
      const user = await profileApi.updateProfile(input);
      setState({ loading: false, error: null, success: true });
      return { name: user.name, image: user.image, phone: user.phone, cpf: user.cpf };
    } catch (err) {
      const message =
        err instanceof ApiError ? getApiErrorMessage(err) : 'Erro ao atualizar perfil.';
      setState({ loading: false, error: message, success: false });
      return null;
    }
  }, []);

  const reset = useCallback(() => setState(INITIAL), []);

  return { ...state, mutate, reset };
}

export interface UseChangePasswordResult extends MutationState {
  mutate: (input: ChangePasswordInput) => Promise<boolean>;
  reset: () => void;
}

export function useChangePassword(): UseChangePasswordResult {
  const [state, setState] = useState<MutationState>(INITIAL);

  const mutate = useCallback(async (input: ChangePasswordInput) => {
    setState({ loading: true, error: null, success: false });
    try {
      await profileApi.changePassword(input);
      setState({ loading: false, error: null, success: true });
      return true;
    } catch (err) {
      const message = err instanceof ApiError ? getApiErrorMessage(err) : 'Erro ao trocar senha.';
      setState({ loading: false, error: message, success: false });
      return false;
    }
  }, []);

  const reset = useCallback(() => setState(INITIAL), []);

  return { ...state, mutate, reset };
}
