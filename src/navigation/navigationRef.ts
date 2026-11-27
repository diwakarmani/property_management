import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

// Root navigation from outside a screen: gates, the sign-in sheet and resumed actions
// (ADR-0010 Amendment 3).
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const navigateRoot = (route: string, params?: object): boolean => {
  if (!navigationRef.isReady()) return false;
  (navigationRef.navigate as (name: string, params?: object) => void)(route, params);
  return true;
};
