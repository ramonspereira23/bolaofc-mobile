/**
 * Adapter de push notifications.
 *
 * Hoje é um STUB que responde `undetermined` — permite a UI renderizar o
 * prompt de opt-in sem crashar. Quando a Fase 1 comercial instalar
 * `expo-notifications` + `expo-device`, basta trocar `noopAdapter` por uma
 * implementação real (exemplo comentado abaixo).
 *
 * Contrato do backend para registrar o token está em
 * `docs/BLOQUEIOS-BACKEND.md` seção "Push Notifications".
 */

import type { PushAdapter } from './types';

const noopAdapter: PushAdapter = {
  async requestPermission() {
    return 'undetermined';
  },
  async getPermission() {
    return 'undetermined';
  },
  async getPushToken() {
    return null;
  },
};

let current: PushAdapter = noopAdapter;

export function setPushAdapter(next: PushAdapter): void {
  current = next;
}

export function getPushAdapter(): PushAdapter {
  return current;
}

/*
// Implementação real (quando `expo-notifications` for adicionado):
//
// import * as Notifications from 'expo-notifications';
// import * as Device from 'expo-device';
//
// export const expoPushAdapter: PushAdapter = {
//   async requestPermission() {
//     const { status } = await Notifications.requestPermissionsAsync();
//     return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
//   },
//   async getPermission() {
//     const { status } = await Notifications.getPermissionsAsync();
//     return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
//   },
//   async getPushToken() {
//     if (!Device.isDevice) return null;
//     const token = await Notifications.getExpoPushTokenAsync();
//     return token.data;
//   },
// };
//
// setPushAdapter(expoPushAdapter);
*/
