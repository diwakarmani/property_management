import { getAvailableRoles, type RoleKey } from '@/utils/roleUtils';

// A screen shown over MainApp until its condition clears (ADR-0010 Amendment 3).
export type SessionGate = 'RoleSelection' | 'LocationSetup' | 'BiometricEnroll' | null;

export interface SessionGateInput {
  isAuthenticated: boolean;
  activeRole: RoleKey | null;
  roles: string[] | undefined | null;
  hasSelectedLocation: boolean;
  locked: boolean;
  biometricSupported: boolean | null;
  biometricPromptShown: boolean;
}

export const computeSessionGate = (s: SessionGateInput): SessionGate => {
  if (s.isAuthenticated && s.activeRole === null && getAvailableRoles(s.roles).length > 1) {
    return 'RoleSelection';
  }
  // Guests browse as buyers, so they pick a city first too.
  const browsesAsBuyer = !s.isAuthenticated || s.activeRole === 'buyer';
  if (browsesAsBuyer && !s.hasSelectedLocation) return 'LocationSetup';
  // One-time opt-in, only on devices with biometrics enrolled.
  if (s.isAuthenticated && !s.locked && s.biometricSupported === true && !s.biometricPromptShown) {
    return 'BiometricEnroll';
  }
  return null;
};
