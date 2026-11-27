import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AdminService, type AgentSummaryDTO } from '@/api/services/admin.service';
import { colors, spacing, typography } from '@/theme';
import { useSheetBottomPadding } from '@/hooks/useSheetBottomPadding';

interface AgentPickerModalProps {
  visible: boolean;
  /** The listing's current agent, left out of the list. */
  excludeId?: number;
  title: string;
  onPick: (agent: AgentSummaryDTO) => void;
  onCancel: () => void;
}

/** Choose an active agent, for moving a listing to them (admin, ADR-0004/0005). */
const AgentPickerModal = ({
  visible,
  excludeId,
  title,
  onPick,
  onCancel,
}: AgentPickerModalProps) => {
  const sheetPad = useSheetBottomPadding(spacing.lg);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'agents', 'ACTIVE'],
    queryFn: async () => (await AdminService.listAgents('ACTIVE')).data.data?.content ?? [],
    enabled: visible,
  });
  const agents = (data ?? []).filter((a) => a.id !== excludeId);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.panel, sheetPad]}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.note}>Its enquiries move with it. Both agents are notified.</Text>
          {isLoading ? (
            <ActivityIndicator style={{ margin: spacing.lg }} color={colors.primary} />
          ) : isError ? (
            <TouchableOpacity onPress={() => refetch()} accessibilityRole="button">
              <Text style={styles.link}>Could not load agents. Try again</Text>
            </TouchableOpacity>
          ) : (
            <FlatList
              data={agents}
              keyExtractor={(a) => String(a.id)}
              ListEmptyComponent={<Text style={styles.note}>No other active agents.</Text>}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => onPick(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Move to ${item.name}`}
                >
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.meta}>
                    {[item.brokerageName, item.email].filter(Boolean).join(' · ')}
                  </Text>
                </TouchableOpacity>
              )}
            />
          )}
          <TouchableOpacity style={styles.cancel} onPress={onCancel} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  panel: {
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  note: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginVertical: spacing.sm,
  },
  row: {
    minHeight: 56,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingVertical: spacing.sm,
  },
  name: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.semibold,
    color: colors.text,
  },
  meta: { fontSize: typography.fontSize.sm, color: colors.textSecondary },
  link: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semibold,
    marginVertical: spacing.md,
  },
  cancel: {
    minHeight: 48,
    marginTop: spacing.md,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: colors.text, fontWeight: typography.fontWeight.semibold },
});

export default AgentPickerModal;
