import { useCallback, useEffect, useState } from 'react';

import { markOnboardingDone, readOnboardingDone, resetOnboarding } from './storage';

interface UseOnboardingGate {
  /** `true` enquanto a flag ainda não foi lida do AsyncStorage. */
  loading: boolean;
  /** Depois do boot, indica se o onboarding já foi concluído. */
  done: boolean;
  /** Marca como concluído (persiste) e libera a navegação. */
  complete: () => Promise<void>;
  /** Reseta (útil para dev/testes). */
  reset: () => Promise<void>;
}

/*
 * Estado compartilhado em nível de módulo.
 *
 * Sem isso, cada call-site de `useOnboardingGate()` teria o próprio
 * `useState` — a tela de Onboarding marcava `done=true` no AsyncStorage
 * e no seu próprio state, mas o gate raiz (outra instância do hook)
 * continuava com `done=false` e reenviava o usuário de volta para o
 * onboarding, criando o loop reportado pelo usuário.
 */
interface Snapshot {
  done: boolean;
  loading: boolean;
}

let shared: Snapshot = { done: false, loading: true };
let hydrating: Promise<void> | null = null;
const subscribers = new Set<(s: Snapshot) => void>();

function notify() {
  for (const listener of subscribers) listener(shared);
}

async function hydrate(): Promise<void> {
  if (!shared.loading) return;
  if (hydrating) return hydrating;
  hydrating = (async () => {
    const v = await readOnboardingDone();
    shared = { done: v, loading: false };
    notify();
  })();
  return hydrating;
}

/**
 * Gate que controla se o onboarding deve ser exibido.
 *
 * Regra:
 * - Novo dispositivo: `done=false` → fluxo de auth mostra slides.
 * - Concluído uma vez: `done=true` → pula slides, vai direto para `/login`.
 *
 * O estado é compartilhado entre todos os call-sites — marcar `done` numa
 * tela atualiza o gate raiz imediatamente.
 */
export function useOnboardingGate(): UseOnboardingGate {
  const [snapshot, setSnapshot] = useState<Snapshot>(shared);

  useEffect(() => {
    subscribers.add(setSnapshot);
    void hydrate();
    return () => {
      subscribers.delete(setSnapshot);
    };
  }, []);

  const complete = useCallback(async () => {
    await markOnboardingDone();
    shared = { done: true, loading: false };
    notify();
  }, []);

  const reset = useCallback(async () => {
    await resetOnboarding();
    shared = { done: false, loading: false };
    notify();
  }, []);

  return { loading: snapshot.loading, done: snapshot.done, complete, reset };
}
