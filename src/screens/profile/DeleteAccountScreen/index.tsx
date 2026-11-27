import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { UserService } from '@/api/services/user.service';
import { AuthService } from '@/api/services/auth.service';
import { removeBiometricPreference } from '@/utils/helpers/storage';
import { logout } from '@/store/slices/authSlice';
import { toast } from '@/utils/toast';
import { colors, spacing, typography } from '@/theme';
import type { AppDispatch, RootState } from '@/store';

type Mode = 'password' | 'code';
type Errors = Partial<Record<'password' | 'code' | 'confirmText', string>>;

const messageOf = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/**
 * Delete my account (store requirement, ADR-0008 Am. 1 and 3): password or a code to the
 * account email, plus typing DELETE. Same rules and wording as web.
 */
const DeleteAccountScreen = ({ navigation }: any) => {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);
  const isAdmin = !!user?.roles?.includes('SUPER_ADMIN');
  const [mode, setMode] = useState<Mode>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [codeNote, setCodeNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const sendCode = async () => {
    if (!user?.email || sending) return;
    setSending(true);
    try {
      await AuthService.sendOtp({ identifier: user.email });
      setCodeNote(`A 6-digit code is on its way to ${user.email}. It expires in 5 minutes.`);
    } catch (error) {
      setCodeNote(messageOf(error, 'We could not send a code. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setFormError(null);
    try {
      await UserService.deleteMe(
        mode === 'code' ? { otpIdentifier: user?.email ?? '', otpCode: code.trim() } : { password },
      );
      if (user?.id != null) await removeBiometricPreference(user.id).catch(() => {});
      // Back to the top of Profile first: once signed out it shows the guest panel.
      navigation.popToTop?.();
      await dispatch(logout());
      toast.success('Your account was deleted.');
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 400) {
        setErrors(
          mode === 'code'
            ? { code: 'That code is wrong or expired. Send a new one.' }
            : { password: 'That password is not right.' },
        );
      } else {
        // 409: an agent with live listings, or an admin (another admin must close it).
        setFormError(messageOf(error, 'We could not delete your account. Please try again.'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const submit = () => {
    const e: Errors = {};
    if (confirmText.trim() !== 'DELETE') e.confirmText = 'Type DELETE in capitals to confirm.';
    if (mode === 'password' && !password) e.password = 'Enter your password.';
    if (mode === 'code' && !/^\d{6}$/.test(code.trim())) e.code = 'Enter the 6-digit code.';
    setErrors(e);
    if (Object.keys(e).length) return;
    Alert.alert(
      'Delete your account for good?',
      'Your name, contact details, saved homes and sign-in go at once. This cannot be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        { text: 'Delete my account', style: 'destructive', onPress: () => void remove() },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Delete account
        </Text>
        <View style={styles.backBtn} />
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.lead}>
              This removes your name, contact details, saved homes and sign-in. Messages you sent to
              agents stay with them without your contact details. This cannot be undone.
            </Text>
            {isAdmin ? (
              <Text style={styles.notice} testID="admin-cannot-delete">
                Admin accounts are closed by another admin.
              </Text>
            ) : (
              <>
                {!!formError && (
                  <Text style={styles.formError} accessibilityRole="alert">
                    {formError}
                  </Text>
                )}
                {mode === 'password' ? (
                  <>
                    <Input
                      label="Your password"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                      error={errors.password}
                      placeholder="Your password"
                      autoComplete="current-password"
                    />
                    <TouchableOpacity onPress={() => setMode('code')} accessibilityRole="button">
                      <Text style={styles.link}>
                        Confirm with a code sent to {user?.email} instead
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      onPress={sendCode}
                      loading={sending}
                      disabled={sending}
                    >
                      {codeNote ? 'Send a new code' : 'Send me a code'}
                    </Button>
                    {!!codeNote && <Text style={styles.note}>{codeNote}</Text>}
                    <Input
                      label="6-digit code"
                      value={code}
                      onChangeText={setCode}
                      keyboardType="number-pad"
                      maxLength={6}
                      error={errors.code}
                      placeholder="123456"
                      autoComplete="one-time-code"
                    />
                    <TouchableOpacity
                      onPress={() => setMode('password')}
                      accessibilityRole="button"
                    >
                      <Text style={styles.link}>Use my password instead</Text>
                    </TouchableOpacity>
                  </>
                )}
                <Input
                  label="Type DELETE to confirm"
                  value={confirmText}
                  onChangeText={setConfirmText}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  error={errors.confirmText}
                  placeholder="DELETE"
                />
                <Button variant="danger" onPress={submit} loading={deleting} disabled={deleting}>
                  Delete my account
                </Button>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  content: { padding: spacing.md },
  card: {
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.sm,
  },
  lead: {
    fontSize: typography.fontSize.md,
    color: colors.text,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  notice: { fontSize: typography.fontSize.md, color: colors.textSecondary, lineHeight: 22 },
  formError: {
    padding: spacing.sm,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    color: '#991B1B',
    fontSize: typography.fontSize.sm,
  },
  link: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semibold,
    fontSize: typography.fontSize.sm,
    marginBottom: spacing.md,
    paddingVertical: spacing.xs,
  },
  note: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginVertical: spacing.sm,
  },
});

export default DeleteAccountScreen;
