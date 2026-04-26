/**
 * Persistência segura da sessão usando `expo-secure-store`.
 *
 * - iOS: Keychain (classe `kSecClassGenericPassword`).
 * - Android: Keystore/SharedPreferences criptografado.
 *
 * A sessão é serializada em **um único item** com `tokenStorageKey` para evitar
 * descompasso entre accessToken/refreshToken/user quando escrevemos/lemos.
 */

import * as SecureStore from 'expo-secure-store';

import type { AuthSession } from './types';

const SESSION_KEY = 'palpiteiros.auth.session';

function hasNativeSecureStore(): boolean {
  /*
   * `isAvailableAsync` é assíncrono; aqui apenas verificamos se a plataforma
   * expõe a função (Web não expõe). Em Web caímos para localStorage como
   * fallback — aceitável para o `expo start --web` em dev; em produção o app
   * distribuído é nativo.
   */
  return typeof SecureStore?.getItemAsync === 'function';
}

export async function readSession(): Promise<AuthSession | null> {
  try {
    let raw: string | null;
    if (hasNativeSecureStore()) {
      raw = await SecureStore.getItemAsync(SESSION_KEY);
    } else if (typeof globalThis.localStorage !== 'undefined') {
      raw = globalThis.localStorage.getItem(SESSION_KEY);
    } else {
      raw = null;
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || !parsed.accessToken || !parsed.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeSession(session: AuthSession): Promise<void> {
  const payload = JSON.stringify(session);
  if (hasNativeSecureStore()) {
    await SecureStore.setItemAsync(SESSION_KEY, payload, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
  } else if (typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.setItem(SESSION_KEY, payload);
  }
}

export async function clearSession(): Promise<void> {
  if (hasNativeSecureStore()) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } else if (typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.removeItem(SESSION_KEY);
  }
}

/**
 * Leitura **síncrona** do accessToken, usada pelo cliente HTTP para montar o
 * cabeçalho `Authorization`. Só é populada depois do primeiro boot do app
 * (ver `AuthProvider.hydrate`) porque o SecureStore é assíncrono.
 */
let inMemoryAccessToken: string | undefined;

export function getAccessTokenSync(): string | undefined {
  return inMemoryAccessToken;
}

export function setAccessTokenSync(token: string | undefined): void {
  inMemoryAccessToken = token;
}
