import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

/**
 * Closes the sign-in sheet that sits over the app (ADR-0010 Am. 3). Renders nothing when
 * there is nothing underneath to go back to.
 */
const AuthCloseButton = ({ navigation }: { navigation: any }) => {
  const root = navigation?.getParent?.();
  if (!root?.canGoBack?.()) return null;
  return <CloseButton onClose={() => root.goBack()} />;
};

const CloseButton = ({ onClose }: { onClose: () => void }) => {
  const insets = useSafeAreaInsets();
  return (
    <TouchableOpacity
      onPress={onClose}
      style={[styles.button, { top: insets.top + spacing.sm }]}
      accessibilityRole="button"
      accessibilityLabel="Close"
      hitSlop={8}
      testID="auth-close"
    >
      <Ionicons name="close" size={22} color={colors.white} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    left: spacing.md,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
});

export default AuthCloseButton;
