import { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@fastshot/auth';
import { Colors, Typography, Spacing, Radii } from '@/constants/theme';
import * as Haptics from 'expo-haptics';

type AuthMode = 'password' | 'otp';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { error: routeError } = useLocalSearchParams<{ error?: string }>();
  const { signInWithEmail, isLoading, error } = useAuth();

  const [authMode, setAuthMode] = useState<AuthMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const passwordRef = useRef<TextInput>(null);
  const otpRef = useRef<TextInput>(null);

  const handlePasswordLogin = async () => {
    if (!email.trim()) {
      Alert.alert('Missing Info', 'Please enter your email address.');
      return;
    }
    if (!password.trim()) {
      Alert.alert('Missing Info', 'Please enter your password.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await signInWithEmail(email.trim().toLowerCase(), password);
  };

  const handleSendOtp = async () => {
    if (!email.trim()) {
      Alert.alert('Missing Info', 'Please enter your email address.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const { supabase } = await import('@/lib/supabase');
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: false },
      });
      if (otpError) {
        Alert.alert('Error', otpError.message);
      } else {
        setOtpSent(true);
        Alert.alert('Code Sent', `Check ${email} for your one-time sign-in code.`);
      }
    } catch {
      Alert.alert('Error', 'Failed to send code. Please try again.');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) {
      Alert.alert('Missing Info', 'Please enter the 6-digit code from your email.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const { supabase } = await import('@/lib/supabase');
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otpCode.trim(),
        type: 'email',
      });
      if (verifyError) {
        Alert.alert('Invalid Code', verifyError.message);
      }
    } catch {
      Alert.alert('Error', 'Failed to verify code. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + Spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo / Hero */}
        <View style={styles.hero}>
          <Text style={styles.logoEmoji}>💊</Text>
          <Text style={styles.appName}>MediScan</Text>
          <Text style={styles.tagline}>Your personal medicine vault</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <Text style={styles.cardSubtitle}>Sign in to access your medication vault</Text>

          {/* Mode Toggle */}
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'password' && styles.modeBtnActive]}
              onPress={() => setAuthMode('password')}
            >
              <Text style={[styles.modeBtnText, authMode === 'password' && styles.modeBtnTextActive]}>
                Password
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'otp' && styles.modeBtnActive]}
              onPress={() => setAuthMode('otp')}
            >
              <Text style={[styles.modeBtnText, authMode === 'otp' && styles.modeBtnTextActive]}>
                Magic Link
              </Text>
            </TouchableOpacity>
          </View>

          {/* Email Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="your@email.com"
              placeholderTextColor={Colors.textTertiary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              returnKeyType={authMode === 'password' ? 'next' : 'done'}
              onSubmitEditing={() => {
                if (authMode === 'password') passwordRef.current?.focus();
                else handleSendOtp();
              }}
            />
          </View>

          {authMode === 'password' ? (
            <>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Password</Text>
                <TextInput
                  ref={passwordRef}
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={Colors.textTertiary}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="password"
                  returnKeyType="done"
                  onSubmitEditing={handlePasswordLogin}
                />
              </View>

              {(error || routeError) && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>
                    {error?.message ?? routeError ?? 'Sign-in failed. Please try again.'}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
                onPress={handlePasswordLogin}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Sign In</Text>
                )}
              </TouchableOpacity>

              <Link href="/(auth)/signup" asChild>
                <TouchableOpacity style={styles.linkBtn}>
                  <Text style={styles.linkText}>
                    Don&apos;t have an account?{' '}
                    <Text style={styles.linkTextBold}>Create one</Text>
                  </Text>
                </TouchableOpacity>
              </Link>
            </>
          ) : (
            <>
              {otpSent && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>6-Digit Code</Text>
                  <TextInput
                    ref={otpRef}
                    style={[styles.input, styles.otpInput]}
                    placeholder="• • • • • •"
                    placeholderTextColor={Colors.textTertiary}
                    value={otpCode}
                    onChangeText={setOtpCode}
                    keyboardType="number-pad"
                    maxLength={6}
                    returnKeyType="done"
                    onSubmitEditing={handleVerifyOtp}
                  />
                </View>
              )}

              {(error || routeError) && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>
                    {error?.message ?? routeError ?? 'Sign-in failed. Please try again.'}
                  </Text>
                </View>
              )}

              {!otpSent ? (
                <TouchableOpacity
                  style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
                  onPress={handleSendOtp}
                  disabled={isLoading}
                  activeOpacity={0.8}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Send Magic Link</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
                    onPress={handleVerifyOtp}
                    disabled={isLoading}
                    activeOpacity={0.8}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Verify & Sign In</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.linkBtn} onPress={() => setOtpSent(false)}>
                    <Text style={styles.linkText}>
                      Resend code?{' '}
                      <Text style={styles.linkTextBold}>Try again</Text>
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <Link href="/(auth)/signup" asChild>
                <TouchableOpacity style={styles.linkBtn}>
                  <Text style={styles.linkText}>
                    New here?{' '}
                    <Text style={styles.linkTextBold}>Create account</Text>
                  </Text>
                </TouchableOpacity>
              </Link>
            </>
          )}
        </View>

        <Text style={styles.legalText}>
          By continuing you agree to our Terms of Service and Privacy Policy.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: {
    flexGrow: 1,
    paddingHorizontal: Spacing.base,
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  logoEmoji: {
    fontSize: 60,
    marginBottom: Spacing.sm,
  },
  appName: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  card: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
    marginBottom: Spacing.base,
  },
  cardTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  cardSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    padding: 3,
    marginBottom: Spacing.lg,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: 9,
  },
  modeBtnActive: {
    backgroundColor: Colors.surface,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 2,
  },
  modeBtnText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  modeBtnTextActive: {
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.semiBold,
  },
  fieldGroup: {
    marginBottom: Spacing.md,
  },
  fieldLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: 14,
    fontSize: Typography.sizes.base,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  otpInput: {
    letterSpacing: 8,
    textAlign: 'center',
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  errorBox: {
    backgroundColor: Colors.emergencyRedLight,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    fontSize: Typography.sizes.sm,
    color: Colors.emergencyRed,
    fontWeight: Typography.weights.medium,
  },
  primaryBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semiBold,
    color: '#fff',
  },
  linkBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  linkText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  linkTextBold: {
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.semiBold,
  },
  legalText: {
    fontSize: 11,
    color: Colors.textTertiary,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: Spacing.base,
  },
});
