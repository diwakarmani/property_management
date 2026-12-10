import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { colors, typography, spacing } from '@/theme';
import { InquiryService } from '@/api/services/inquiry.service';
import { PublicService, normalizePhone } from '@/api/services/public.service';
import { enquiryPhoneError } from '@/utils/validation/phone';
import type { RootState } from '@/store';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const ContactAgentScreen = () => {
  const route = useRoute();
  const navigation = useNavigation<any>();
  const { propertyId, propertyTitle, ownerNote } = (route.params as any) ?? {};
  const user = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);
  const [sending, setSending] = useState(false);
  const [sentAsGuest, setSentAsGuest] = useState(false);

  const [name, setName] = useState(
    user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() : '',
  );
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [message, setMessage] = useState(() => {
    if (!propertyTitle) return '';
    return ownerNote
      ? `I own this home (${propertyTitle}). Please update the listing: it has been sold or rented, or I want it taken off the market. Please contact me to confirm.`
      : `Hi, I'm interested in "${propertyTitle}". Please share more details.`;
  });
  const [touched, setTouched] = useState(false);
  const [phoneLeft, setPhoneLeft] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const errors = {
    name: !name.trim() ? 'Name is required' : '',
    email: !EMAIL_RE.test(email.trim()) ? 'A valid email is required' : '',
    phone: enquiryPhoneError(phone),
    message: message.trim().length < 5 ? 'Please write a short message' : '',
  };
  const isValid = !errors.name && !errors.email && !errors.phone && !errors.message;

  const submit = async () => {
    setTouched(true);
    if (!isValid || !propertyId || sending) return;
    setSending(true);
    try {
      if (isAuthenticated) {
        await InquiryService.create({
          propertyId,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          message: message.trim(),
        });
        navigation.goBack();
      } else {
        // Guests use the public route; the agent replies by email (ADR-0007 Am. 2).
        await PublicService.guestInquiry(propertyId, {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: normalizePhone(phone)!,
          message: message.trim(),
        });
        setSentAsGuest(true);
      }
    } catch {
      // The API client already showed why (limits, closed listing, network).
    } finally {
      setSending(false);
    }
  };

  if (sentAsGuest) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.sentWrap} testID="guest-inquiry-sent">
          <View style={styles.sentIcon}>
            <Ionicons name="checkmark-circle" size={44} color={colors.success} />
          </View>
          <Text style={styles.sentTitle} accessibilityRole="header">
            Message sent
          </Text>
          <Text style={styles.sentBody}>
            The agent will reply to {email.trim().toLowerCase()}. We also sent you a copy.
          </Text>
          <TouchableOpacity
            style={styles.submitBtn}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
          >
            <Text style={styles.submitBtnText}>Back to the listing</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const inputStyle = (field: string, hasError: boolean) => [
    styles.input,
    focusedField === field && styles.inputFocused,
    touched && hasError && styles.inputError,
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Contact Agent</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {!!propertyTitle && (
            <View style={styles.propertyBadge}>
              <Ionicons name="home-outline" size={16} color={colors.primary} />
              <Text style={styles.propertyTitle} numberOfLines={2}>
                {propertyTitle}
              </Text>
            </View>
          )}

          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={18} color={colors.info} />
            <Text style={styles.infoText}>
              Your inquiry will be sent directly to the listing agent. They typically respond within
              24 hours.
            </Text>
          </View>

          <Text style={styles.label}>Your Name *</Text>
          <View style={inputStyle('name', !!errors.name)}>
            <Ionicons
              name="person-outline"
              size={18}
              color={focusedField === 'name' ? colors.primary : colors.textLight}
            />
            <TextInput
              style={styles.inputText}
              value={name}
              onChangeText={setName}
              placeholder="Full name"
              placeholderTextColor={colors.textLight}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
            />
          </View>
          {touched && !!errors.name && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errors.name}</Text>
            </View>
          )}

          <Text style={styles.label}>Email *</Text>
          <View style={inputStyle('email', !!errors.email)}>
            <Ionicons
              name="mail-outline"
              size={18}
              color={focusedField === 'email' ? colors.primary : colors.textLight}
            />
            <TextInput
              style={styles.inputText}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textLight}
              keyboardType="email-address"
              autoCapitalize="none"
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
            />
          </View>
          {touched && !!errors.email && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errors.email}</Text>
            </View>
          )}

          <Text style={styles.label}>Phone *</Text>
          <View style={inputStyle('phone', !!errors.phone)}>
            <Ionicons
              name="call-outline"
              size={18}
              color={focusedField === 'phone' ? colors.primary : colors.textLight}
            />
            <TextInput
              style={styles.inputText}
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone number"
              maxLength={20}
              autoComplete="tel"
              accessibilityLabel="Phone number, required"
              placeholderTextColor={colors.textLight}
              keyboardType="phone-pad"
              onFocus={() => setFocusedField('phone')}
              onBlur={() => {
                setFocusedField(null);
                setPhoneLeft(true);
              }}
            />
          </View>
          {/* The button stays disabled until the phone is right, so say why once they leave the field. */}
          {(touched || (phoneLeft && !!phone.trim())) && !!errors.phone ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errors.phone}</Text>
            </View>
          ) : (
            <Text style={styles.fieldHint}>The agent uses it to call you back.</Text>
          )}

          <Text style={styles.label}>Message *</Text>
          <View style={[inputStyle('message', !!errors.message), styles.textAreaWrap]}>
            <TextInput
              style={styles.textArea}
              value={message}
              onChangeText={setMessage}
              placeholder="Write your message…"
              placeholderTextColor={colors.textLight}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              onFocus={() => setFocusedField('message')}
              onBlur={() => setFocusedField(null)}
            />
          </View>
          {touched && !!errors.message && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.error} />
              <Text style={styles.errorText}>{errors.message}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.submitBtn, (!isValid || sending) && styles.submitBtnDisabled]}
            onPress={submit}
            disabled={!isValid || sending}
            accessibilityState={{ disabled: !isValid || sending, busy: sending }}
            accessibilityRole="button"
            accessibilityLabel="Send inquiry"
          >
            <Ionicons name="send" size={18} color={colors.white} />
            <Text style={styles.submitBtnText}>{sending ? 'Sending…' : 'Send Inquiry'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  sentWrap: {
    flex: 1,
    alignItems: 'stretch',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sentIcon: { alignItems: 'center', marginBottom: spacing.md },
  sentTitle: {
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  sentBody: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    fontSize: typography.fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  safeArea: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 38,
    height: 38,
  },
  headerTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },

  propertyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySurface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  propertyTitle: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.primary,
  },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.infoSurface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#BEE3F8',
  },
  infoText: {
    flex: 1,
    fontSize: typography.fontSize.xs,
    color: colors.info,
    lineHeight: 16,
  },

  label: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: spacing.md,
    letterSpacing: 0.2,
  },
  fieldHint: {
    marginTop: 4,
    fontSize: typography.fontSize.xs,
    color: colors.textLight,
  },

  input: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  inputFocused: { borderColor: colors.primary, backgroundColor: colors.white },
  inputError: { borderColor: colors.error },
  inputText: {
    flex: 1,
    fontSize: typography.fontSize.md,
    color: colors.text,
  },
  textAreaWrap: {
    height: 'auto',
    minHeight: 120,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
  },
  textArea: {
    flex: 1,
    width: '100%',
    fontSize: typography.fontSize.md,
    color: colors.text,
    minHeight: 100,
  },

  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  errorText: {
    fontSize: typography.fontSize.xs,
    color: colors.error,
  },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 14,
    marginTop: spacing.xl,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  submitBtnDisabled: { opacity: 0.55 },
  submitBtnText: {
    color: colors.white,
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
  },
});

export default ContactAgentScreen;
