import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { getPushAdapter } from './pushAdapter';
import { registerPushToken } from './pushApi';
import type { PushPermissionStatus } from './types';
import { track } from '../../lib/analytics';
import { captureException } from '../../lib/errorReporting';

interface UsePushStatus {
  status: PushPermissionStatus;
  registered: boolean;
  loading: boolean;
  request: () => Promise<PushPermissionStatus>;
}

/**
 * Hook de consentimento de push. Não faz nada "mágico" no boot — a UI
 * decide QUANDO pedir (recomendado: após 1º palpite salvo).
 */
export function usePushConsent(): UsePushStatus {
  const [status, setStatus] = useState<PushPermissionStatus>('undetermined');
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const current = await getPushAdapter().getPermission();
        if (!cancelled) setStatus(current);
      } catch (err) {
        captureException(err, { where: 'usePushConsent.getPermission' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const request = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getPushAdapter().requestPermission();
      setStatus(next);
      track('push_opt_in', { granted: next === 'granted' });
      if (next === 'granted') {
        try {
          const token = await getPushAdapter().getPushToken();
          if (token) {
            const result = await registerPushToken({
              token,
              platform: Platform.OS,
            });
            setRegistered(result.registered);
          }
        } catch (err) {
          captureException(err, { where: 'usePushConsent.register' });
        }
      }
      return next;
    } finally {
      setLoading(false);
    }
  }, []);

  return { status, registered, loading, request };
}
