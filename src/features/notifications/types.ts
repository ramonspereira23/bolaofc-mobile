export type PushPermissionStatus = 'granted' | 'denied' | 'undetermined';

export interface PushRegistrationPayload {
  /** Token Expo (ou APNs/FCM) atribuído ao device. */
  token: string;
  /** `ios` | `android` | `web`. */
  platform: string;
  /** Locale atual do device (ex.: `pt-BR`). */
  locale?: string;
  /** App version (ex.: `1.0.0`). */
  appVersion?: string;
}

export interface PushAdapter {
  requestPermission: () => Promise<PushPermissionStatus>;
  getPermission: () => Promise<PushPermissionStatus>;
  getPushToken: () => Promise<string | null>;
}
