import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

import { Pressable } from '../components/ui/RNPressable';
import { useAuth } from '../auth';
import { t } from '../i18n/pt-BR';
import { env } from '../lib/env';
import { formatCpf, formatPhone, isValidCpf, isValidPhone, onlyDigits } from '../lib/validation/cpf';
import { colors, radius, spacing, typography } from '../theme';

const bundledBrandLogo = require('../../assets/icon.png');
const SAVED_EMAIL_KEY = 'bolaofc.auth.savedEmail.v1';

type Mode = 'signin' | 'register';

export function LoginScreen() {
  const { signIn, register, isMock } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const brandLogoUri = env.apiBase ? `${env.apiBase.replace(/\/+$/, '')}/logo.png` : '';

  useEffect(() => {
    AsyncStorage.getItem(SAVED_EMAIL_KEY)
      .then((saved) => {
        if (saved) {
          setEmail(saved);
          setRememberEmail(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        if (rememberEmail) {
          await AsyncStorage.setItem(SAVED_EMAIL_KEY, email.trim()).catch(() => {});
        } else {
          await AsyncStorage.removeItem(SAVED_EMAIL_KEY).catch(() => {});
        }
        await signIn({ email, password });
      } else {
        if (!isValidCpf(cpf)) throw new Error(t.auth.invalidCpf);
        if (!isValidPhone(phone)) throw new Error(t.auth.invalidPhone);
        await register({ name, cpf: onlyDigits(cpf), phone: onlyDigits(phone), email, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setSubmitting(false);
    }
  };

  const disabled =
    submitting ||
    !email.trim() ||
    password.length < 1 ||
    (mode === 'register' && (!name.trim() || !cpf.trim() || !isValidCpf(cpf) || !isValidPhone(phone)));

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
    >
      <LinearGradient
        colors={['#e8f5e9', '#f0fdf4', '#f4f4f5', '#e8f5e9']}
        locations={[0, 0.35, 0.65, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* ── Brand ── */}
          <View style={styles.brandRow}>
            {!logoFailed && brandLogoUri ? (
              <Image
                source={{ uri: brandLogoUri }}
                style={styles.brandLogo}
                resizeMode="cover"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <Image
                source={bundledBrandLogo}
                style={styles.brandLogo}
                resizeMode="contain"
                accessibilityLabel={t.auth.signInTitle}
              />
            )}
            <Text style={styles.brandName}>{t.auth.signInTitle}</Text>
          </View>

          {/* ── Mock badge ── */}
          {isMock ? (
            <View style={styles.mockBadge}>
              <Text style={styles.mockBadgeText}>{t.auth.mockBadge}</Text>
            </View>
          ) : null}

          {/* ── Register: name + cpf + phone ── */}
          {mode === 'register' ? (
            <>
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder={t.auth.nameLabel}
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="card-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={cpf}
                  onChangeText={(v) => setCpf(formatCpf(v))}
                  keyboardType="number-pad"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder="CPF (000.000.000-00)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={14}
                />
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="phone-portrait-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={phone}
                  onChangeText={(v) => setPhone(formatPhone(v))}
                  keyboardType="phone-pad"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder="(11) 98765-4321"
                  placeholderTextColor={colors.textMuted}
                  maxLength={15}
                />
              </View>
            </>
          ) : null}

          {/* ── Email ── */}
          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
              placeholder="voce@exemplo.com"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          {/* ── Password ── */}
          {(mode === 'signin' || mode === 'register') ? (
            <>
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.inputWithAction]}
                  placeholder="Sua senha"
                  placeholderTextColor={colors.textMuted}
                />
                <Pressable
                  accessibilityRole="button"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setShowPassword((v) => !v)}
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>

              {/* Forgot link + remember toggle */}
              {mode === 'signin' ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => router.push('/(auth)/forgot-password')}
                    style={styles.forgotRow}
                  >
                    <Text style={styles.forgotLink}>{t.auth.forgotPassword}</Text>
                  </Pressable>

                  <View style={styles.rememberRow}>
                    <Text style={styles.rememberLabel}>{t.auth.rememberEmail}</Text>
                    <Switch
                      value={rememberEmail}
                      onValueChange={setRememberEmail}
                      trackColor={{ false: colors.border, true: colors.primaryMuted }}
                      thumbColor={rememberEmail ? colors.primary : colors.textMuted}
                      ios_backgroundColor={colors.border}
                    />
                  </View>
                </>
              ) : null}
            </>
          ) : null}

          {/* ── Error ── */}
          {error ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* ── Primary button ── */}
          <Pressable
            accessibilityRole="button"
            onPress={handleSubmit}
            disabled={disabled}
            style={({ pressed }) => [
              styles.primaryButton,
              disabled && styles.primaryButtonDisabled,
              pressed && !disabled && styles.primaryButtonPressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <View style={styles.primaryButtonInner}>
                <Text style={styles.primaryButtonText}>
                  {mode === 'signin' ? t.auth.submitSignIn : t.auth.submitRegister}
                </Text>
                <Ionicons name="arrow-forward" size={18} color={colors.textOnPrimary} />
              </View>
            )}
          </Pressable>

          {/* ── Footer link ── */}
          <Pressable
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => { setMode(mode === 'signin' ? 'register' : 'signin'); setError(null); }}
            style={styles.linkButton}
          >
            <Text style={styles.linkButtonText}>
              {mode === 'signin' ? t.auth.switchToRegister : t.auth.switchToSignIn}
            </Text>
          </Pressable>
        </View>

        {/* ── Powered by footer ── */}
        <Text style={styles.poweredBy}>
          Powered by <Text style={styles.poweredByBold}>RP TECH</Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e8f5e9',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.10)',
    padding: spacing.xl,
    gap: spacing.md,
    shadowColor: '#16a34a',
    shadowOpacity: 0.12,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  brandRow: {
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  brandLogo: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  mockBadge: {
    backgroundColor: colors.warningBackground,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  mockBadgeText: {
    color: colors.warningText,
    fontSize: 13,
    lineHeight: 18,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  inputWithAction: {
    paddingRight: spacing.xs,
  },
  eyeButton: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -spacing.xs,
  },
  forgotLink: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  rememberLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    flex: 1,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    minHeight: 52,
  },
  primaryButtonPressed: {
    backgroundColor: colors.primaryPressed,
  },
  primaryButtonDisabled: {
    backgroundColor: colors.primaryMuted,
  },
  primaryButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  primaryButtonText: {
    color: colors.textOnPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  linkButton: {
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  linkButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  poweredBy: {
    marginTop: spacing.xl,
    textAlign: 'center',
    fontSize: 12,
    color: colors.textMuted,
  },
  poweredByBold: {
    fontWeight: '700',
    color: colors.textSecondary,
  },
});
