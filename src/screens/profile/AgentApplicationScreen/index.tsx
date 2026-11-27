import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { useApplyAsAgentMutation, useMyApplicationsQuery } from '@/api/hooks/useAgentApplication';
import {
  applicationBody,
  validateApplication,
  type AgentApplicationDTO,
  type ApplicationFields,
} from '@/api/services/agentApplication.service';
import { fetchUser, selectRole } from '@/store/slices/authSlice';
import { US_STATES } from '@/utils/constants/usStates';
import { colors, spacing, typography } from '@/theme';
import type { AppDispatch, RootState } from '@/store';
import { useSheetBottomPadding } from '@/hooks/useSheetBottomPadding';

const EMPTY: ApplicationFields = {
  licenseNumber: '',
  licenseState: '',
  brokerageName: '',
  yearsExperience: '',
  serviceAreas: '',
  bio: '',
};

const fromPrevious = (a?: AgentApplicationDTO): ApplicationFields =>
  a
    ? {
        licenseNumber: a.licenseNumber ?? '',
        licenseState: a.licenseState ?? '',
        brokerageName: a.brokerageName ?? '',
        yearsExperience: a.yearsExperience != null ? String(a.yearsExperience) : '',
        serviceAreas: a.serviceAreas ?? '',
        bio: a.bio ?? '',
      }
    : EMPTY;

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

/**
 * Become an agent (ADR-0004, ADR-0008): apply, wait for review, re-apply after a rejection.
 * Approval adds the agent role; the app then switches to the agent view (AppNavigator).
 */
const AgentApplicationScreen = ({ navigation }: any) => {
  const sheetPad = useSheetBottomPadding(spacing.md);
  const dispatch = useDispatch<AppDispatch>();
  const roles = useSelector((s: RootState) => s.auth.user?.roles ?? []);
  const isAgent = roles.includes('REALTOR');
  const { data: applications, isLoading, isError, refetch } = useMyApplicationsQuery();
  const apply = useApplyAsAgentMutation();
  const latest = applications?.[0];

  // Coming back to this screen re-reads the decision and the roles (approval adds REALTOR).
  useFocusEffect(
    useCallback(() => {
      void refetch();
      void dispatch(fetchUser());
    }, [refetch, dispatch]),
  );

  const [form, setForm] = useState<ApplicationFields | null>(null);
  const fields = form ?? fromPrevious(latest);
  const [errors, setErrors] = useState<Partial<Record<keyof ApplicationFields, string>>>({});
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const set = (key: keyof ApplicationFields) => (value: string) =>
    setForm({ ...fields, [key]: value });

  const submit = () => {
    const e = validateApplication(fields);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    apply.mutate(applicationBody(fields), { onSuccess: () => setForm(null) });
  };

  const stateName = US_STATES.find(([code]) => code === fields.licenseState)?.[1];

  const header = (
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
        Become an agent
      </Text>
      <View style={styles.backBtn} />
    </View>
  );

  let body: React.ReactNode;
  if (isAgent) {
    body = (
      <View style={styles.card} testID="application-approved">
        <Ionicons name="checkmark-circle" size={36} color={colors.success} />
        <Text style={styles.cardTitle}>{"You're an agent"}</Text>
        <Text style={styles.cardText}>Your application was approved. You can list homes now.</Text>
        <Button onPress={() => dispatch(selectRole('realtor'))} style={styles.cardButton}>
          Open the agent view
        </Button>
      </View>
    );
  } else if (isLoading) {
    body = <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  } else if (isError) {
    body = (
      <View style={styles.card}>
        <Text style={styles.cardText}>We could not load your application.</Text>
        <Button onPress={() => refetch()} variant="outline" style={styles.cardButton}>
          Try again
        </Button>
      </View>
    );
  } else if (latest?.status === 'PENDING') {
    body = (
      <View style={styles.card} testID="application-pending">
        <Ionicons name="time-outline" size={36} color={colors.primary} />
        <Text style={styles.cardTitle}>In review</Text>
        <Text style={styles.cardText}>
          An admin is reviewing your application. We will email you the decision. Meanwhile you can
          keep browsing and saving homes.
        </Text>
        <View style={styles.facts}>
          <Fact label="Sent" value={formatDate(latest.createdAt)} />
          <Fact
            label="License"
            value={`${latest.licenseNumber ?? ''} (${latest.licenseState ?? ''})`}
          />
          <Fact label="Brokerage" value={latest.brokerageName ?? ''} />
        </View>
      </View>
    );
  } else if (latest?.status === 'APPROVED') {
    // Approved but without the agent role: an admin removed it afterwards.
    body = (
      <View style={styles.card}>
        <Text style={styles.cardText}>
          Your agent access is not active. Contact support to restore it.
        </Text>
      </View>
    );
  } else {
    body = (
      <View style={styles.formCard} testID="application-form">
        {latest?.status === 'REJECTED' ? (
          <View style={styles.rejected} accessibilityRole="alert">
            <Text style={styles.rejectedText}>
              Your last application was not approved
              {latest.reviewedAt ? ` on ${formatDate(latest.reviewedAt)}` : ''}.
              {latest.rejectionReason ? ` Reason: ${latest.rejectionReason}` : ''} You can correct
              it and apply again.
            </Text>
          </View>
        ) : (
          <Text style={styles.intro}>
            Agents list homes and answer buyers here. Tell us about your license and an admin will
            review it. We email you the decision.
          </Text>
        )}
        <Input
          label="License number"
          value={fields.licenseNumber}
          onChangeText={set('licenseNumber')}
          error={errors.licenseNumber}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={50}
          placeholder="License number"
        />
        <Text style={styles.label}>License state</Text>
        <TouchableOpacity
          style={[styles.select, !!errors.licenseState && styles.selectError]}
          onPress={() => setStatePickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`License state, ${stateName ?? 'not chosen'}`}
          testID="license-state"
        >
          <Text style={stateName ? styles.selectValue : styles.selectPlaceholder}>
            {stateName ?? 'Choose a state'}
          </Text>
          <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
        {!!errors.licenseState && (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle" size={14} color={colors.error} />
            <Text style={styles.error}>{errors.licenseState}</Text>
          </View>
        )}
        <Input
          label="Brokerage"
          value={fields.brokerageName}
          onChangeText={set('brokerageName')}
          error={errors.brokerageName}
          maxLength={150}
          placeholder="Brokerage"
        />
        <Input
          label="Years of experience (optional)"
          value={fields.yearsExperience}
          onChangeText={set('yearsExperience')}
          error={errors.yearsExperience}
          keyboardType="number-pad"
          maxLength={2}
          placeholder="0"
        />
        <Input
          label="Areas you serve (optional)"
          value={fields.serviceAreas}
          onChangeText={set('serviceAreas')}
          error={errors.serviceAreas}
          hint="Cities or neighborhoods, separated by commas."
          maxLength={500}
          placeholder="Austin, Round Rock"
        />
        <Input
          label="About you (optional)"
          value={fields.bio}
          onChangeText={set('bio')}
          error={errors.bio}
          hint="Shown on your public agent page once you are approved."
          multiline
          maxLength={2000}
          placeholder="A few lines about your work"
        />
        <Text style={styles.note}>
          An admin reviews every application. We do not check licenses with state registries
          automatically.
        </Text>
        <Button onPress={submit} loading={apply.isPending} disabled={apply.isPending}>
          Send application
        </Button>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {header}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        visible={statePickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStatePickerOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheet, sheetPad]}>
            <Text style={styles.sheetTitle}>License state</Text>
            <FlatList
              data={US_STATES}
              keyExtractor={([code]) => code}
              renderItem={({ item: [code, name] }) => (
                <TouchableOpacity
                  style={styles.sheetRow}
                  onPress={() => {
                    setForm({ ...fields, licenseState: code });
                    setStatePickerOpen(false);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.sheetRowText}>{name}</Text>
                  {code === fields.licenseState && (
                    <Ionicons name="checkmark" size={18} color={colors.primary} />
                  )}
                </TouchableOpacity>
              )}
            />
            <Button variant="ghost" onPress={() => setStatePickerOpen(false)}>
              Cancel
            </Button>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact}>
    <Text style={styles.factLabel}>{label}</Text>
    <Text style={styles.factValue}>{value}</Text>
  </View>
);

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
  content: { padding: spacing.md, paddingBottom: spacing['2xl'] },
  card: {
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.sm,
  },
  cardTitle: {
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  cardText: {
    fontSize: typography.fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  cardButton: { alignSelf: 'stretch', marginTop: spacing.sm },
  facts: { alignSelf: 'stretch', marginTop: spacing.sm, gap: spacing.sm },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  factLabel: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  factValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
  },
  formCard: {
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.xs,
  },
  intro: {
    fontSize: typography.fontSize.md,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  rejected: {
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: spacing.md,
  },
  rejectedText: { fontSize: typography.fontSize.sm, color: '#991B1B', lineHeight: 20 },
  label: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  select: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  selectError: { borderColor: colors.error, marginBottom: 4 },
  selectValue: { fontSize: typography.fontSize.md, color: colors.text },
  selectPlaceholder: { fontSize: typography.fontSize.md, color: colors.textLight },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.md },
  error: { color: colors.error, fontSize: typography.fontSize.xs },
  note: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginVertical: spacing.md,
    lineHeight: 20,
  },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.md,
  },
  sheetTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  sheetRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  sheetRowText: { fontSize: typography.fontSize.md, color: colors.text },
});

export default AgentApplicationScreen;
