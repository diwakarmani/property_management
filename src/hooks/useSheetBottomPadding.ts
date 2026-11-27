import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { spacing } from '@/theme';

/**
 * Bottom padding for a sheet anchored to the bottom of a Modal (ADR-0010 Amendment 4).
 * Android 15+ (target API 36) draws modals under the system navigation bar, so a sheet's
 * fixed padding is not enough there; on iOS the inset is about the same as the old padding.
 * Reads the context directly so a screen rendered without a provider (tests) gets no inset.
 */
export const useSheetBottomPadding = (base = 0) => {
  const bottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  return { paddingBottom: Math.max(base, bottom + spacing.sm) };
};
