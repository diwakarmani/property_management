import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useSheetBottomPadding } from '@/hooks/useSheetBottomPadding';

interface ReasonModalProps {
  visible: boolean;
  title: string;
  prompt: string;
  confirmLabel: string;
  /** The reason is required (reject, suspend); the server refuses a blank one. */
  required?: boolean;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

/** Asks for a reason the affected person will see (ADR-0004). */
const ReasonModal = ({
  visible,
  title,
  prompt,
  confirmLabel,
  required = true,
  busy = false,
  onConfirm,
  onCancel,
}: ReasonModalProps) => {
  const sheetPad = useSheetBottomPadding(spacing.lg);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason('');
    setError(null);
    onCancel();
  };
  const confirm = () => {
    const value = reason.trim();
    if (required && !value) {
      setError('Give a reason. The person will see it.');
      return;
    }
    if (value.length > 1000) {
      setError('Use 1,000 characters or fewer.');
      return;
    }
    setError(null);
    onConfirm(value);
    setReason('');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.panel, sheetPad]}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.prompt}>{prompt}</Text>
          <TextInput
            style={[styles.input, !!error && styles.inputError]}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason"
            placeholderTextColor={colors.textLight}
            multiline
            maxLength={1000}
            accessibilityLabel="Reason"
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.row}>
            <TouchableOpacity style={styles.cancel} onPress={close} accessibilityRole="button">
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirm, busy && { opacity: 0.6 }]}
              onPress={confirm}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ busy, disabled: busy }}
            >
              <Text style={styles.confirmText}>{busy ? 'Working…' : confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  panel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    color: colors.text,
  },
  prompt: { fontSize: typography.fontSize.sm, color: colors.textSecondary, lineHeight: 20 },
  input: {
    minHeight: 96,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.sm,
    fontSize: typography.fontSize.md,
    color: colors.text,
    textAlignVertical: 'top',
  },
  inputError: { borderColor: colors.error },
  error: { color: colors.error, fontSize: typography.fontSize.sm },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  cancel: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: colors.text, fontWeight: typography.fontWeight.semibold },
  confirm: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: colors.white, fontWeight: typography.fontWeight.bold },
});

export default ReasonModal;
