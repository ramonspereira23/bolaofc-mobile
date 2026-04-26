import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { fetchAuthenticatedUser } from './meApi';
import { mobileAuthApi } from './mobileAuthApi';
import { clearSession, readSession, setAccessTokenSync, writeSession } from './secureTokenStorage';
import type { AuthSession, AuthUser, RegisterInput, SignInInput } from './types';
import { identify, resetAnalytics, track } from '../lib/analytics';
import { getApiErrorMessage, isApiError, onUnauthorized } from '../lib/api';
import { setRefreshHandler } from '../lib/api/refresh';
import { captureException, clearErrorReportingUser } from '../lib/errorReporting';

export interface AuthContextValue {
  /** `true` enquanto o boot ainda não terminou de ler o SecureStore. */
  loading: boolean;
  /** Usuário logado ou `null`. */
  user: AuthUser | null;
  /** `true` quando o backend mockado está ativo (útil para badges em dev). */
  isMock: boolean;
  signIn: (input: SignInInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  /** Atualiza o usuário local (e persiste na sessão). Use após editar perfil. */
  updateUser: (patch: Partial<Omit<AuthUser, 'id'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((next: AuthSession | null) => {
    setSession(next);
    setAccessTokenSync(next?.accessToken);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await readSession();
      if (cancelled) return;
      if (stored) {
        // Define o token em memória ANTES de chamar enrichSession — sem isso,
        // o apiClient não envia o header Authorization e GET /api/me retorna
        // 401, fazendo enrichSession silenciosamente retornar a sessão antiga
        // (sem phone/cpf) e disparando a guard de perfil incompleto.
        setAccessTokenSync(stored.accessToken);

        // Enriquece a sessão restaurada com dados frescos do /api/me
        // (garante que phone, cpf, hasCpf etc. estejam atualizados mesmo
        // em sessões salvas antes dessas melhorias no backend).
        const enriched = await enrichSession(stored);
        if (cancelled) return;
        await writeSession(enriched);
        applySession(enriched);
      } else {
        applySession(null);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [applySession, enrichSession]);

  /** Busca dados frescos do /api/me e funde com a sessão (cpf, phone, etc.). */
  const enrichSession = useCallback(async (session: AuthSession): Promise<AuthSession> => {
    if (mobileAuthApi.isMock) return session;
    try {
      const fresh = await fetchAuthenticatedUser();
      return { ...session, user: { ...session.user, ...fresh } };
    } catch (err) {
      console.warn('[AuthContext] enrichSession failed:', err);
      return session;
    }
  }, []);

  const signIn = useCallback(
    async (input: SignInInput) => {
      track('login_attempted', { method: 'email' });
      try {
        const raw = await mobileAuthApi.signIn(input);
        setAccessTokenSync(raw.accessToken); // token em memória antes de GET /api/me
        const next = await enrichSession(raw);
        await writeSession(next);
        applySession(next);
        identify(next.user.id, { email: next.user.email });
        track('login_succeeded', { userId: next.user.id });
      } catch (err) {
        if (isApiError(err)) {
          const message = getApiErrorMessage(err);
          track('login_failed', { reason: message });
          throw new Error(message);
        }
        track('login_failed', { reason: err instanceof Error ? err.message : 'unknown' });
        throw err;
      }
    },
    [applySession, enrichSession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      track('signup_attempted', { method: 'email' });
      try {
        const raw = await mobileAuthApi.register(input);
        setAccessTokenSync(raw.accessToken); // token em memória antes de GET /api/me
        const next = await enrichSession(raw);
        await writeSession(next);
        applySession(next);
        identify(next.user.id, { email: next.user.email });
        track('signup_succeeded', { userId: next.user.id });
      } catch (err) {
        if (isApiError(err)) {
          const message = getApiErrorMessage(err);
          track('signup_failed', { reason: message });
          throw new Error(message);
        }
        track('signup_failed', { reason: err instanceof Error ? err.message : 'unknown' });
        throw err;
      }
    },
    [applySession, enrichSession],
  );

  const signOut = useCallback(async () => {
    try {
      await mobileAuthApi.signOut(session?.refreshToken);
    } catch (err) {
      // Logout no backend é best-effort: registramos o erro para observabilidade
      // mas seguimos limpando a sessão local (usuário espera sair de qualquer jeito).
      captureException(err, { where: 'AuthContext.signOut' });
    } finally {
      await clearSession();
      applySession(null);
      clearErrorReportingUser();
      track('logout');
      resetAnalytics();
    }
  }, [applySession, session?.refreshToken]);

  const updateUser = useCallback(
    async (patch: Partial<Omit<AuthUser, 'id'>>) => {
      if (!session) return;
      const nextSession: AuthSession = {
        ...session,
        user: { ...session.user, ...patch },
      };
      await writeSession(nextSession);
      applySession(nextSession);
    },
    [applySession, session],
  );

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      if (!session) return;
      void (async () => {
        await clearSession();
        applySession(null);
      })();
    });
    return unsubscribe;
  }, [applySession, session]);

  useEffect(() => {
    setRefreshHandler(async () => {
      if (!session?.refreshToken) return false;
      try {
        const next = await mobileAuthApi.refresh(session.refreshToken);
        await writeSession(next);
        applySession(next);
        return true;
      } catch {
        return false;
      }
    });
    return () => setRefreshHandler(null);
  }, [applySession, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      user: session?.user ?? null,
      isMock: mobileAuthApi.isMock,
      signIn,
      register,
      signOut,
      updateUser,
    }),
    [loading, session?.user, signIn, register, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth precisa ser usado dentro de <AuthProvider>.');
  }
  return ctx;
}
