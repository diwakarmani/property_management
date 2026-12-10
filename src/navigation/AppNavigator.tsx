import React, { useCallback, useEffect, useRef } from 'react';
import { BUYER_ROLES } from '@/utils/rbac/permissions';
import { AppState } from 'react-native';
import { NavigationContainer, LinkingOptions } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector, useDispatch, useStore } from 'react-redux';
import { loadSavedLocation } from '@/store/slices/locationSlice';
import {
  bootstrapSession,
  clearPendingAction,
  fetchUser,
  loadBiometricState,
  selectRole,
} from '@/store/slices/authSlice';
import { toast } from '@/utils/toast';
import AuthNavigator from './AuthNavigator';
import BiometricLockScreen from '@/screens/auth/BiometricLockScreen';
import BiometricEnrollScreen from '@/screens/auth/BiometricEnrollScreen';
import LocationSelectionScreen from '@/screens/location/LocationSelectionScreen';
import NotificationsScreen from '@/screens/profile/NotificationsScreen';
import AgentApplicationScreen from '@/screens/profile/AgentApplicationScreen';
import PropertyDetailScreen from '@/screens/property/PropertyDetailsScreen';
import ContactAgentScreen from '@/screens/property/ContactAgentScreen';
import RealtorProfileScreen from '@/screens/realtor/RealtorProfileScreen';
import MainTabNavigator from './MainTabNavigator';
import AdminNavigator from './AdminNavigator';
import RealtorNavigator from './RealtorNavigator';
import RoleSelectionScreen from '@/screens/auth/RoleSelectionScreen';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import BootScreen from '@/screens/BootScreen';
import type { RootState, AppDispatch } from '@/store';
import type { RootStackParamList } from './types';
import { pickRoleKey } from '@/utils/roleUtils';
import { navigationRef, navigateRoot } from './navigationRef';
import { computeSessionGate, type SessionGate } from './sessionGate';
import { runPendingAction } from './pendingAction';
import type { RoleKey } from '@/utils/roleUtils';

export type { RoleKey };
export { pickRoleKey };

const Stack = createStackNavigator<RootStackParamList>();

const linking: LinkingOptions<any> = {
  prefixes: ['propertyapp://', 'https://propertyapp.mithilasoftech.com'],
  config: {
    screens: {
      Auth: {
        screens: {
          VerifyEmail: {
            path: 'verify-email',
            parse: { token: (token: string) => token },
          },
        },
      },
    },
  },
};

export const requiresLocationSelection = (
  roles: string[] | undefined | null,
  hasSelectedLocation: boolean,
): boolean => {
  const r = roles ?? [];
  return !hasSelectedLocation && r.includes('BUYER') && pickRoleKey(r) === 'buyer';
};

const MainAppScreen = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const activeRole = useSelector((state: RootState) => state.auth.activeRole);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  // Guests browse with the buyer tabs; actions that need an account ask for sign-in.
  // Guest and buyer render the same element tree, so signing in (or a session ending)
  // never remounts the tabs: scroll, stack and form state survive.
  const roleKey = isAuthenticated ? (activeRole ?? pickRoleKey(user?.roles)) : 'guest';

  switch (roleKey) {
    case 'admin':
      return (
        <ProtectedRoute requiredRoles={['SUPER_ADMIN']}>
          <AdminNavigator />
        </ProtectedRoute>
      );
    case 'realtor':
      return (
        <ProtectedRoute requiredRoles={['REALTOR']}>
          <RealtorNavigator />
        </ProtectedRoute>
      );
    case 'guest':
    case 'buyer':
    default:
      return (
        <ProtectedRoute requiredRoles={isAuthenticated ? BUYER_ROLES : undefined}>
          <MainTabNavigator />
        </ProtectedRoute>
      );
  }
};

const currentRootRoute = (): string | undefined =>
  navigationRef.isReady() ? navigationRef.getRootState()?.routes.at(-1)?.name : undefined;

const AppNavigator = () => {
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const {
    isAuthenticated,
    bootstrapped,
    bootstrapFailed,
    activeRole,
    locked,
    biometricSupported,
    biometricPromptShown,
    pendingAction,
  } = useSelector((state: RootState) => state.auth);
  const user = useSelector((state: RootState) => state.auth.user);
  const { hasSelected } = useSelector((state: RootState) => state.location);

  const gate = computeSessionGate({
    isAuthenticated,
    activeRole,
    roles: user?.roles,
    hasSelectedLocation: hasSelected,
    locked,
    biometricSupported,
    biometricPromptShown,
  });
  const showLock = isAuthenticated && locked;
  // A stored session the server could not confirm (offline at launch) waits on the Boot
  // screen with Retry; it is not shown the app as a guest.
  const showBoot = !bootstrapped || bootstrapFailed;
  const mainShown = !showBoot && !showLock;

  useEffect(() => {
    dispatch(loadSavedLocation());
    dispatch(bootstrapSession());
    dispatch(loadBiometricState());
  }, [dispatch]);

  // Gates sit on top of MainApp (ADR-0010 Am. 3). Push the open gate whenever it is not
  // on top, including after Android back popped it while its condition still holds.
  // The ref holds the gate of the last committed render, so ensureGate never targets a
  // screen the navigator has not registered yet.
  const gateRef = useRef<SessionGate>(null);
  const ensureGate = useCallback(() => {
    const open = gateRef.current;
    if (!open || !navigationRef.isReady()) return;
    if (currentRootRoute() !== open) navigateRoot(open);
  }, []);
  const openGate = mainShown ? gate : null;
  useEffect(() => {
    gateRef.current = openGate;
    ensureGate();
  }, [openGate, ensureGate]);

  // Resume what a guest asked for, once signed in and past every gate.
  useEffect(() => {
    if (!mainShown || !isAuthenticated || gate !== null || !pendingAction) return;
    const action = pendingAction;
    dispatch(clearPendingAction());
    void runPendingAction(action, { roles: user?.roles, navigate: navigateRoot });
  }, [mainShown, isAuthenticated, gate, pendingAction, dispatch, user?.roles]);

  // Roles change on the server (agent approval, removal): re-read them when the app comes
  // back to the foreground, at most once a minute.
  const lastUserRefresh = useRef(0);
  useEffect(() => {
    if (!isAuthenticated) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || Date.now() - lastUserRefresh.current < 60_000) return;
      lastUserRefresh.current = Date.now();
      void dispatch(fetchUser());
    });
    return () => sub.remove();
  }, [isAuthenticated, dispatch]);

  // Approval adds REALTOR while the person is signed in: open the agent view (ADR-0008).
  const agentSeen = useRef<{ id?: number; agent: boolean } | null>(null);
  const isAgentNow = !!user?.roles?.includes('REALTOR');
  useEffect(() => {
    if (!isAuthenticated || user?.id == null) {
      agentSeen.current = null;
      return;
    }
    const before = agentSeen.current;
    agentSeen.current = { id: user.id, agent: isAgentNow };
    if (before && before.id === user.id && !before.agent && isAgentNow) {
      void dispatch(selectRole('realtor'));
      toast.success('You are approved as an agent.');
    }
  }, [isAuthenticated, user?.id, isAgentNow, dispatch]);

  const onStateChange = useCallback(() => {
    // Closing the sign-in sheet without signing in drops the pending action.
    const auth = store.getState().auth;
    if (!auth.isAuthenticated && auth.pendingAction && currentRootRoute() !== 'Auth') {
      dispatch(clearPendingAction());
    }
    ensureGate();
  }, [store, dispatch, ensureGate]);

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      onReady={ensureGate}
      onStateChange={onStateChange}
    >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {showBoot ? (
          <Stack.Screen name="Boot" component={BootScreen} />
        ) : showLock ? (
          <Stack.Screen name="BiometricLock" component={BiometricLockScreen} />
        ) : (
          <>
            <Stack.Screen name="MainApp" component={MainAppScreen} />
            <Stack.Screen name="LocationSelection" component={LocationSelectionScreen} />
            {isAuthenticated && (
              <Stack.Screen name="Notifications" component={NotificationsScreen} />
            )}
            {isAuthenticated && (
              <Stack.Screen name="AgentApplication" component={AgentApplicationScreen} />
            )}
            <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} />
            <Stack.Screen name="RealtorProfile" component={RealtorProfileScreen} />
            {/* NN-4: a notification-opened PropertyDetail lives on this root stack (per Bug 13),
                so its "Send Enquiry" -> navigate('ContactAgent', ...) needs this route here too. */}
            <Stack.Screen name="ContactAgent" component={ContactAgentScreen} />
            {!isAuthenticated && (
              <Stack.Screen
                name="Auth"
                component={AuthNavigator}
                options={{ presentation: 'modal' }}
              />
            )}
            {gate === 'RoleSelection' && (
              <Stack.Screen
                name="RoleSelection"
                component={RoleSelectionScreen}
                options={{
                  presentation: 'transparentModal',
                  cardStyle: { backgroundColor: 'transparent' },
                  gestureEnabled: false,
                }}
              />
            )}
            {gate === 'LocationSetup' && (
              <Stack.Screen
                name="LocationSetup"
                component={LocationSelectionScreen}
                options={{ gestureEnabled: false }}
              />
            )}
            {gate === 'BiometricEnroll' && (
              <Stack.Screen
                name="BiometricEnroll"
                component={BiometricEnrollScreen}
                options={{ gestureEnabled: false }}
              />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
