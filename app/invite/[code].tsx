import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../src/auth';
import { Pressable } from '../../src/components/ui/RNPressable';
import { Screen } from '../../src/components/Screen';
import { useToast } from '../../src/components/Toast';
import {
  groupsApi,
  setPendingInviteCode,
  useActiveGroup,
  useJoinGroup,
  useMyGroups,
} from '../../src/features/groups';
import type { InvitePreview } from '../../src/features/groups';
import { track } from '../../src/lib/analytics';
import { getApiErrorMessage, isApiError } from '../../src/lib/api';
import { haptics } from '../../src/lib/haptics';
import { appShellColors as colors, radius, spacing, typography } from '../../src/theme';

export default function InviteRoute() {
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  const router = useRouter();
  const { user, loading: loadingAuth } = useAuth();
  const toast = useToast();

  const { upsertLocal } = useMyGroups();
  const { setActiveGroup } = useActiveGroup();
  const { run: join, loading: joining, error: joinError } = useJoinGroup();

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setPreviewError('Código de convite inválido.');
      setLoadingPreview(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const result = await groupsApi.previewInvite(code);
        if (cancelled) return;
        setPreview(result);
        track('invite_previewed', { code, valid: true });
      } catch (err) {
        if (cancelled) return;
        const message = isApiError(err) ? getApiErrorMessage(err) : 'Código inválido ou expirado.';
        setPreviewError(message);
        track('invite_previewed', { code, valid: false });
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    track('invite_deeplink_opened', { code, userAuthenticated: Boolean(user) });
  }, [code, user]);

  const handleJoin = useCallback(async () => {
    if (!preview) return;
    if (!user) {
      await setPendingInviteCode(code);
      router.replace('/(auth)/login');
      return;
    }
    try {
      haptics.tap();
      const g = await join({ code });
      upsertLocal(g);
      await setActiveGroup(g.id);
      track('group_joined', { groupId: g.id, via: 'deeplink' });
      haptics.success();
      toast.success(`Você entrou em "${g.name}".`);
      router.replace({ pathname: '/(app)/groups/[id]', params: { id: g.id } });
    } catch (err) {
      const message = isApiError(err) ? getApiErrorMessage(err) : 'Não foi possível entrar no grupo.';
      toast.error(message);
    }
  }, [code, join, preview, router, setActiveGroup, toast, upsertLocal, user]);

  const handleLoginToJoin = useCallback(async () => {
    await setPendingInviteCode(code);
    router.replace('/(auth)/login');
  }, [code, router]);

  const handleCancel = useCallback(() => {
    void setPendingInviteCode(null);
    if (user) {
      router.replace('/(app)');
    } else {
      router.replace('/(auth)/login');
    }
  }, [router, user]);

  return (
    <Screen background={colors.background}>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <Ionicons name="people" size={22} color={colors.textOnPrimary} />
        </View>
        <Text style={styles.title}>Convite para grupo</Text>
        <Text style={styles.subtitle}>Código {code || '—'}</Text>
      </View>

      <View style={styles.card}>
        {loadingPreview || loadingAuth ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.caption}>Verificando convite…</Text>
          </View>
        ) : previewError ? (
          <View style={styles.center}>
            <Ionicons name="alert-circle-outline" size={42} color={colors.danger} />
            <Text style={styles.errorText}>{previewError}</Text>
          </View>
        ) : preview ? (
          <>
            <Text style={styles.groupName}>{preview.name}</Text>
            {preview.description ? (
              <Text style={styles.description}>{preview.description}</Text>
            ) : null}
            <View style={styles.metaRow}>
              <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.metaText}>
                {preview.memberCount} {preview.memberCount === 1 ? 'membro' : 'membros'}
              </Text>
            </View>
          </>
        ) : null}

        {joinError ? <Text style={styles.errorText}>{joinError}</Text> : null}

        {preview ? (
          <View style={styles.actions}>
            {user ? (
              <Pressable
                accessibilityRole="button"
                disabled={joining}
                onPress={handleJoin}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  joining && styles.primaryBtnDisabled,
                  pressed && !joining && styles.primaryBtnPressed,
                ]}
              >
                {joining ? (
                  <ActivityIndicator color={colors.textOnPrimary} />
                ) : (
                  <Text style={styles.primaryText}>Entrar no grupo</Text>
                )}
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={handleLoginToJoin}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
              >
                <Text style={styles.primaryText}>Entrar ou criar conta</Text>
              </Pressable>
            )}
            <Pressable onPress={handleCancel} style={styles.secondaryBtn} accessibilityRole="button">
              <Text style={styles.secondaryText}>Cancelar</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  brandBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.title,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: 1,
  },
  card: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  center: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  groupName: {
    ...typography.heading,
    fontSize: 20,
    color: colors.textPrimary,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorText: {
    color: colors.danger,
    fontWeight: '700',
    textAlign: 'center',
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    backgroundColor: colors.primaryPressed,
  },
  primaryBtnDisabled: {
    backgroundColor: colors.primaryMuted,
  },
  primaryText: {
    color: colors.textOnPrimary,
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryBtn: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  secondaryText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
});
