import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSheetBottomPadding } from '../useSheetBottomPadding';

// S17, found on an Android 15 phone: bottom sheets in a Modal sat under the system
// navigation bar (the contact sheet's Done button was cut off).
const withBottomInset =
  (bottom: number) =>
  ({ children }: { children: React.ReactNode }) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom },
      }}
    >
      {children}
    </SafeAreaProvider>
  );

describe('useSheetBottomPadding', () => {
  it('clears an Android navigation bar (48) even when the sheet had 36 of its own', () => {
    const { result } = renderHook(() => useSheetBottomPadding(36), {
      wrapper: withBottomInset(48),
    });
    expect(result.current.paddingBottom).toBe(56);
  });

  it('keeps the sheet padding when the inset is small (iOS home indicator, 34)', () => {
    const { result } = renderHook(() => useSheetBottomPadding(48), {
      wrapper: withBottomInset(34),
    });
    expect(result.current.paddingBottom).toBe(48);
  });

  it('gives a sheet without padding some room even with no inset', () => {
    const { result } = renderHook(() => useSheetBottomPadding(), { wrapper: withBottomInset(0) });
    expect(result.current.paddingBottom).toBe(8);
  });
});

describe('useSheetBottomPadding without a provider', () => {
  it('treats a missing safe-area provider as no inset instead of throwing', () => {
    const { result } = renderHook(() => useSheetBottomPadding(36));
    expect(result.current.paddingBottom).toBe(36);
  });
});
