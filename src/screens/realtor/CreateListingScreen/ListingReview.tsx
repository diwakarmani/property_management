import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '@/theme';
import type { ReviewSection } from './review';

type Props = {
  sections: ReviewSection[];
  /** Steps before this one offer Edit; this one's fields are on screen already. */
  currentStep: number;
  onEdit: (step: number) => void;
};

const ListingReview = ({ sections, currentStep, onEdit }: Props) => (
  <View style={styles.card} testID="listing-preview">
    <View style={styles.header}>
      <Ionicons name="document-text-outline" size={18} color={colors.primary} />
      <Text style={styles.title} accessibilityRole="header">
        Listing Preview
      </Text>
    </View>
    <Text style={styles.intro}>
      Check every detail before saving. You add photos from My Listings after saving.
    </Text>
    {sections.map((section) => (
      <View key={section.title} style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {section.step !== currentStep && (
            <TouchableOpacity
              onPress={() => onEdit(section.step)}
              style={styles.edit}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${section.title}`}
            >
              <Ionicons name="create-outline" size={14} color={colors.primary} />
              <Text style={styles.editText}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        {section.rows.map((row) => {
          const long = row.key === 'description' || row.key === 'title';
          return (
            <View
              key={row.key}
              style={long ? styles.rowStacked : styles.row}
              testID={`preview-${row.key}`}
            >
              <Text style={styles.label}>{row.label}</Text>
              <Text
                style={[
                  styles.value,
                  long && styles.valueStacked,
                  row.value === null && styles.empty,
                ]}
              >
                {row.value ?? 'Not added'}
              </Text>
            </View>
          );
        })}
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    marginTop: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary,
  },
  intro: {
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 17,
  },
  section: { marginTop: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  edit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
  },
  editText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.primary,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowStacked: {
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  label: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  value: {
    flex: 1,
    textAlign: 'right',
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
  },
  valueStacked: { flex: 0, textAlign: 'left', marginTop: 3 },
  empty: { color: colors.textLight, fontWeight: typography.fontWeight.normal },
});

export default ListingReview;
