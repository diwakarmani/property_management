import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from '@/components/common/Button';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import type { PendingAction } from '@/store/slices/authSlice';
import { colors, spacing, typography } from '@/theme';

interface GuestPromptProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  /** Runs after sign-in, for example opening this tab again. */
  resume?: PendingAction;
  testID?: string;
}

/** What a guest sees where an account is needed: sign in, or either sign-up path (ADR-0008). */
const GuestPrompt = ({ icon, title, body, resume, testID }: GuestPromptProps) => {
  const { requireAuth, openSignUp } = useRequireAuth();
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={32} color={colors.primary} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.body}>{body}</Text>
      <Button onPress={() => requireAuth(resume)} style={styles.primary}>
        Sign in
      </Button>
      <Text style={styles.newHere}>New here? Create a free account</Text>
      <View style={styles.paths}>
        <TouchableOpacity
          style={styles.path}
          onPress={() => openSignUp('buyer')}
          accessibilityRole="button"
          testID="guest-signup-buyer"
        >
          <Ionicons name="home-outline" size={18} color={colors.primary} />
          <Text style={styles.pathText}>Looking for a home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.path}
          onPress={() => openSignUp('agent')}
          accessibilityRole="button"
          testID="guest-signup-agent"
        >
          <Ionicons name="briefcase-outline" size={18} color={colors.primary} />
          <Text style={styles.pathText}>{"I'm an agent"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.fontSize.xl,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    marginTop: spacing.sm,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  primary: { alignSelf: 'stretch', marginTop: spacing.lg },
  newHere: {
    marginTop: spacing.lg,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
  },
  paths: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  path: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  pathText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.primary,
  },
});

export default GuestPrompt;
