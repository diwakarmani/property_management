import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import GuestPrompt from '@/components/common/GuestPrompt';
import { colors, spacing, typography } from '@/theme';
import type { RootState } from '@/store';

/** Profile tab for someone browsing without an account (ADR-0010 Am. 3). */
const GuestProfileScreen = ({ navigation }: any) => {
  const cityName = useSelector((state: RootState) => state.location.selectedCity?.name);

  return (
    <ScrollView style={styles.container} testID="guest-profile">
      <LinearGradient
        colors={[colors.primary, colors.gradientMid, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.avatar}>
          <Ionicons name="person-outline" size={30} color={colors.primary} />
        </View>
        <Text style={styles.heroTitle}>{"You're browsing as a guest"}</Text>
      </LinearGradient>

      <GuestPrompt
        icon="heart-outline"
        title="Sign in to do more"
        body="Save homes, compare them side by side, and keep track of the agents you contact."
      />

      <View style={styles.card}>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('LocationSelection')}
          accessibilityRole="button"
          accessibilityLabel={`City, ${cityName ?? 'not chosen'}. Change city`}
        >
          <Ionicons name="location-outline" size={20} color={colors.primary} />
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>City</Text>
            <Text style={styles.rowValue}>{cityName ?? 'Choose a city'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  hero: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  heroTitle: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.white,
  },
  card: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xl,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: typography.fontSize.xs, color: colors.textSecondary },
  rowValue: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
  },
});

export default GuestProfileScreen;
