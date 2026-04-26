import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput } from 'react-native';

import { Screen } from '../../../src/components/Screen';
import { AppCard, AppText } from '../../../src/components/ui';
import { Pressable } from '../../../src/components/ui/RNPressable';
import { useChangePassword } from '../../../src/features/profile';
import { t } from '../../../src/i18n/pt-BR';
import { haptics } from '../../../src/lib/haptics';
import { appDs, radius, spacing, typography } from '../../../src/theme';

export default function ChangePasswordRoute() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordRepeat, setNewPasswordRepeat] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const changePassword = useChangePassword();

  const onSave = useCallback(async () => {
    setLocalError(null);
    if (newPassword.length < 6) { setLocalError(t.profile.passwordTooShort); return; }
    if (newPassword !== newPasswordRepeat) { setLocalError(t.profile.passwordMismatch); return; }
    haptics.tap();
    const ok = await changePassword.mutate({
      currentPassword: currentPassword || undefined,
      newPassword,
      confirmPassword: newPasswordRepeat,
    });
    if (ok) {
      haptics.success();
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordRepeat('');
    }
  }, [changePassword, currentPassword, newPassword, newPasswordRepeat]);

  return (
    <Screen background={appDs.background} noPadding>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppCard>
          {/* Senha atual */}
          <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
            {t.profile.currentPasswordLabel}
          </AppText>
          <PasswordInput
            value={currentPassword}
            onChange={setCurrentPassword}
            show={showCurrent}
            onToggle={() => setShowCurrent((v) => !v)}
            placeholder="Senha atual"
            textContentType="password"
          />

          {/* Nova senha */}
          <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
            {t.profile.newPasswordLabel}
          </AppText>
          <PasswordInput
            value={newPassword}
            onChange={(v) => { setNewPassword(v); setLocalError(null); }}
            show={showNew}
            onToggle={() => setShowNew((v) => !v)}
            placeholder="Mínimo 6 caracteres"
            textContentType="newPassword"
          />

          {/* Confirmar nova senha */}
          <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
            {t.profile.newPasswordRepeatLabel}
          </AppText>
          <PasswordInput
            value={newPasswordRepeat}
            onChange={(v) => { setNewPasswordRepeat(v); setLocalError(null); }}
            show={showRepeat}
            onToggle={() => setShowRepeat((v) => !v)}
            placeholder="Repita a nova senha"
            textContentType="newPassword"
          />

          {/* Erros */}
          {localError ? (
            <AppText variant="caption" color={appDs.danger} style={styles.feedback}>
              {localError}
            </AppText>
          ) : null}
          {!localError && changePassword.error ? (
            <AppText variant="caption" color={appDs.danger} style={styles.feedback}>
              {changePassword.error}
            </AppText>
          ) : null}
          {changePassword.success ? (
            <AppText variant="caption" color={appDs.primary} style={styles.feedback}>
              {t.profile.passwordSaved}
            </AppText>
          ) : null}

          {/* Botão */}
          <Pressable
            accessibilityRole="button"
            disabled={changePassword.loading}
            onPress={onSave}
            style={({ pressed }) => [
              styles.primaryButton,
              changePassword.loading && styles.primaryButtonDisabled,
              pressed && !changePassword.loading && styles.pressedSoft,
            ]}
          >
            {changePassword.loading ? (
              <ActivityIndicator color={appDs.textOnPrimary} />
            ) : (
              <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
                {t.profile.savePassword}
              </AppText>
            )}
          </Pressable>
        </AppCard>
      </ScrollView>
    </Screen>
  );
}

// ─── Sub-componente: campo de senha com toggle ────────────────────────────────
function PasswordInput({
  value,
  onChange,
  show,
  onToggle,
  placeholder,
  textContentType,
}: {
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  placeholder: string;
  textContentType: 'password' | 'newPassword';
}) {
  return (
    <Pressable
      accessibilityRole="none"
      style={styles.inputWrapper}
    >
      <TextInput
        value={value}
        onChangeText={onChange}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={appDs.textMuted}
        textContentType={textContentType}
        style={styles.inputField}
      />
      <Pressable
        accessibilityRole="button"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={onToggle}
        style={styles.eyeButton}
      >
        <Ionicons
          name={show ? 'eye-outline' : 'eye-off-outline'}
          size={20}
          color={appDs.textMuted}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  fieldLabel: {
    marginTop: spacing.md,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.md,
    backgroundColor: appDs.surfaceElevated,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xxs,
    minHeight: 48,
  },
  inputField: {
    ...typography.body,
    flex: 1,
    color: appDs.text,
    paddingVertical: spacing.sm + 2,
  },
  eyeButton: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  feedback: {
    marginTop: spacing.xs,
  },
  primaryButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: appDs.primary,
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  pressedSoft: {
    opacity: 0.88,
  },
});
