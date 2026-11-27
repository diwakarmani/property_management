import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setPendingAction, type PendingAction } from '@/store/slices/authSlice';
import { useNavigation } from '@react-navigation/native';
import type { AppDispatch, RootState } from '@/store';

export type SignUpPath = 'buyer' | 'agent';

/**
 * Guests get the sign-in sheet instead of the action; the action runs after sign-in
 * (ADR-0008, ADR-0010 Amendment 3). Returns true when the person is already signed in.
 */
export const useRequireAuth = () => {
  const dispatch = useDispatch<AppDispatch>();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  // `Auth` lives on the root stack; navigate() from a nested screen bubbles up to it.
  const navigation = useNavigation<any>();

  const requireAuth = useCallback(
    (action?: PendingAction): boolean => {
      if (isAuthenticated) return true;
      dispatch(setPendingAction(action ?? null));
      navigation.navigate('Auth', { screen: 'Login' });
      return false;
    },
    [dispatch, isAuthenticated, navigation],
  );

  const openSignUp = useCallback(
    (path: SignUpPath) => {
      dispatch(setPendingAction(path === 'agent' ? { type: 'applyAsAgent' } : null));
      navigation.navigate('Auth', { screen: 'Register', params: { path } });
    },
    [dispatch, navigation],
  );

  return { isAuthenticated, requireAuth, openSignUp };
};
