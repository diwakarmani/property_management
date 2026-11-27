/**
 * S7 guest mode, driven through the real root navigator and store (ADR-0010 Am. 3):
 * Main is always mounted, sign-in is a sheet over it, gates sit on top of it, and what a
 * guest asked for runs after sign-in.
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, {
  fetchUser,
  login,
  logout,
  sessionExpired,
  setPendingAction,
} from '@/store/slices/authSlice';
import locationReducer from '@/store/slices/locationSlice';
import { AuthService } from '@/api/services/auth.service';
import { FavoriteService } from '@/api/services/favorite.service';
import { saveTokens } from '@/utils/helpers/storage';
import AppNavigator from '../AppNavigator';

const mainMounts = { count: 0 };
(globalThis as any).__s7MainMounts = mainMounts;

jest.mock('@/api/services/auth.service', () => ({
  AuthService: { login: jest.fn(), getCurrentUser: jest.fn() },
}));
jest.mock('@/api/services/favorite.service', () => ({
  FavoriteService: { addFavorite: jest.fn().mockResolvedValue({ data: { success: true } }) },
}));
jest.mock('@/utils/biometric/biometricService', () => ({
  isHardwareAvailable: jest.fn().mockResolvedValue(false),
  isEnrolled: jest.fn().mockResolvedValue(false),
  getSupportedTypes: jest.fn().mockResolvedValue([]),
  authenticate: jest.fn(),
}));

// The buyer tabs, reduced to what these journeys need.
jest.mock('../MainTabNavigator', () => {
  const ReactMod = require('react');
  const RN = require('react-native');
  const { useSelector } = require('react-redux');
  const { useRequireAuth: useAuthGate } = require('@/hooks/useRequireAuth');
  return function MockTabs() {
    const isAuthenticated = useSelector((s: any) => s.auth.isAuthenticated);
    const { requireAuth } = useAuthGate();
    ReactMod.useEffect(() => {
      (globalThis as any).__s7MainMounts.count += 1;
    }, []);
    return ReactMod.createElement(
      RN.View,
      null,
      ReactMod.createElement(RN.Text, null, isAuthenticated ? 'Buyer tabs' : 'Guest tabs'),
      ReactMod.createElement(
        RN.TouchableOpacity,
        { onPress: () => requireAuth({ type: 'favorite', propertyId: 30 }) },
        ReactMod.createElement(RN.Text, null, 'Save 30'),
      ),
    );
  };
});
jest.mock('../AuthNavigator', () => {
  const ReactMod = require('react');
  const RN = require('react-native');
  const { useDispatch } = require('react-redux');
  const { login: loginThunk } = require('@/store/slices/authSlice');
  return function MockAuth({ navigation }: any) {
    const dispatch = useDispatch();
    return ReactMod.createElement(
      RN.View,
      null,
      ReactMod.createElement(RN.Text, null, 'Sign-in sheet'),
      ReactMod.createElement(
        RN.TouchableOpacity,
        { onPress: () => dispatch(loginThunk({ identifier: 'b@x.com', password: 'p' })) },
        ReactMod.createElement(RN.Text, null, 'Submit sign-in'),
      ),
      ReactMod.createElement(
        RN.TouchableOpacity,
        { onPress: () => navigation.goBack() },
        ReactMod.createElement(RN.Text, null, 'Close sheet'),
      ),
    );
  };
});
jest.mock('@/screens/location/LocationSelectionScreen', () => {
  const ReactMod = require('react');
  const RN = require('react-native');
  const { useDispatch } = require('react-redux');
  const loc = require('@/store/slices/locationSlice');
  return function MockLocation({ route }: any) {
    const dispatch = useDispatch();
    return ReactMod.createElement(
      RN.TouchableOpacity,
      {
        onPress: () => {
          dispatch(loc.selectCity({ id: 1, name: 'Austin' }));
          dispatch(loc.confirmLocation());
        },
      },
      ReactMod.createElement(RN.Text, null, `City screen (${route.name})`),
    );
  };
});
jest.mock('@/screens/auth/RoleSelectionScreen', () => {
  const ReactMod = require('react');
  const RN = require('react-native');
  const { useDispatch } = require('react-redux');
  const { selectRole: pick } = require('@/store/slices/authSlice');
  return function MockRoles() {
    const dispatch = useDispatch();
    return ReactMod.createElement(
      RN.TouchableOpacity,
      { onPress: () => dispatch(pick('buyer')) },
      ReactMod.createElement(RN.Text, null, 'Choose a role'),
    );
  };
});
jest.mock('../RealtorNavigator', () => () => {
  const RN = require('react-native');
  return require('react').createElement(RN.Text, null, 'Agent tabs');
});
jest.mock('../AdminNavigator', () => () => null);
jest.mock('@/screens/auth/BiometricLockScreen', () => () => null);
jest.mock('@/screens/auth/BiometricEnrollScreen', () => () => null);
jest.mock('@/screens/profile/NotificationsScreen', () => () => null);
jest.mock('@/screens/property/PropertyDetailsScreen', () => () => null);
jest.mock('@/screens/property/ContactAgentScreen', () => () => null);
jest.mock('@/screens/realtor/RealtorProfileScreen', () => () => null);
jest.mock('@/screens/profile/AgentApplicationScreen', () => () => {
  const RN = require('react-native');
  return require('react').createElement(RN.Text, null, 'Agent application');
});
jest.mock('@/screens/BootScreen', () => () => {
  const RN = require('react-native');
  return require('react').createElement(RN.Text, null, 'Booting');
});

const makeStore = () =>
  configureStore({
    reducer: { auth: authReducer, location: locationReducer },
    middleware: (gdm) => gdm({ serializableCheck: false }),
  });

const signInAs = (roles: string[]) => {
  (AuthService.login as jest.Mock).mockResolvedValue({
    data: {
      data: {
        accessToken: 'a',
        refreshToken: 'r',
        id: 5,
        email: 'b@x.com',
        firstName: 'Robin',
        lastName: 'B',
        roles,
      },
    },
  });
};

const renderApp = async (store = makeStore()) => {
  const screen = render(
    <Provider store={store}>
      <AppNavigator />
    </Provider>,
  );
  await waitFor(() => expect(screen.queryByText('Booting')).toBeNull());
  return { screen, store };
};

describe('guest mode navigation (S7)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mainMounts.count = 0;
    const storage = require('@/utils/helpers/storage');
    await storage.clearTokens();
    await storage.set('selectedLocation', { city: { id: 1, name: 'Austin' }, mode: 'city' });
  });

  it('opens the app as a guest: buyer tabs, no sign-in screen first', async () => {
    const { screen } = await renderApp();
    expect(await screen.findByText('Guest tabs')).toBeTruthy();
    expect(screen.queryByText('Sign-in sheet')).toBeNull();
  });

  it('asks a first-time guest for a city over the app, then closes the gate', async () => {
    await require('@/utils/helpers/storage').remove('selectedLocation');
    const { screen } = await renderApp();
    expect(await screen.findByText('City screen (LocationSetup)')).toBeTruthy();
    fireEvent.press(screen.getByText('City screen (LocationSetup)'));
    await waitFor(() => expect(screen.queryByText('City screen (LocationSetup)')).toBeNull());
    expect(screen.getByText('Guest tabs')).toBeTruthy();
    expect(mainMounts.count).toBe(1);
  });

  it('heart as a guest -> sign-in sheet -> signed in on the same screen, and the save goes through', async () => {
    signInAs(['BUYER']);
    const { screen, store } = await renderApp();
    fireEvent.press(await screen.findByText('Save 30'));
    expect(await screen.findByText('Sign-in sheet')).toBeTruthy();
    expect(store.getState().auth.pendingAction).toEqual({ type: 'favorite', propertyId: 30 });

    fireEvent.press(screen.getByText('Submit sign-in'));

    await waitFor(() => expect(FavoriteService.addFavorite).toHaveBeenCalledWith(30));
    await waitFor(() => expect(screen.queryByText('Sign-in sheet')).toBeNull());
    expect(screen.getByText('Buyer tabs')).toBeTruthy();
    expect(mainMounts.count).toBe(1); // Main was never unmounted
    expect(store.getState().auth.pendingAction).toBeNull();
  });

  it('closing the sheet without signing in drops the pending action', async () => {
    const { screen, store } = await renderApp();
    fireEvent.press(await screen.findByText('Save 30'));
    fireEvent.press(await screen.findByText('Close sheet'));
    await waitFor(() => expect(screen.queryByText('Sign-in sheet')).toBeNull());
    expect(store.getState().auth.pendingAction).toBeNull();
    expect(FavoriteService.addFavorite).not.toHaveBeenCalled();
  });

  it('a two-role account chooses a role over Main; the save waits until then', async () => {
    signInAs(['BUYER', 'REALTOR']);
    const { screen } = await renderApp();
    fireEvent.press(await screen.findByText('Save 30'));
    fireEvent.press(await screen.findByText('Submit sign-in'));
    expect(await screen.findByText('Choose a role')).toBeTruthy();
    expect(FavoriteService.addFavorite).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Choose a role'));

    await waitFor(() => expect(screen.queryByText('Choose a role')).toBeNull());
    await waitFor(() => expect(FavoriteService.addFavorite).toHaveBeenCalledWith(30));
    expect(screen.getByText('Buyer tabs')).toBeTruthy();
  });

  it('an agent signing in from guest gets the agent app, and a hearted save is not attempted', async () => {
    signInAs(['REALTOR']);
    const { screen } = await renderApp();
    fireEvent.press(await screen.findByText('Save 30'));
    fireEvent.press(await screen.findByText('Submit sign-in'));
    expect(await screen.findByText('Agent tabs')).toBeTruthy();
    expect(FavoriteService.addFavorite).not.toHaveBeenCalled();
  });

  it('signing out leaves a guest in the same city, with no city gate', async () => {
    signInAs(['BUYER']);
    const { screen, store } = await renderApp();
    await act(async () => {
      await store.dispatch(login({ identifier: 'b@x.com', password: 'p' }) as any);
    });
    expect(await screen.findByText('Buyer tabs')).toBeTruthy();
    await act(async () => {
      await store.dispatch(logout() as any);
    });
    expect(await screen.findByText('Guest tabs')).toBeTruthy();
    expect(store.getState().location.selectedCity?.name).toBe('Austin');
    expect(screen.queryByText(/City screen/)).toBeNull();
  });

  it('an expired session drops to guest without unmounting Main', async () => {
    signInAs(['BUYER']);
    const { screen, store } = await renderApp();
    await act(async () => {
      await store.dispatch(login({ identifier: 'b@x.com', password: 'p' }) as any);
    });
    expect(await screen.findByText('Buyer tabs')).toBeTruthy();
    act(() => {
      store.dispatch(sessionExpired());
    });
    expect(await screen.findByText('Guest tabs')).toBeTruthy();
    expect(mainMounts.count).toBe(1);
  });

  it('a stored session the server cannot confirm waits on Boot (Retry), not as a guest', async () => {
    jest.useFakeTimers();
    await saveTokens('stored', 'stored-r');
    (AuthService.getCurrentUser as jest.Mock).mockRejectedValue(new Error('Network Error'));
    const store = makeStore();
    const screen = render(
      <Provider store={store}>
        <AppNavigator />
      </Provider>,
    );
    await act(async () => {
      await jest.advanceTimersByTimeAsync(40_000);
    });
    expect(store.getState().auth.bootstrapFailed).toBe(true);
    expect(screen.getByText('Booting')).toBeTruthy();
    expect(screen.queryByText('Guest tabs')).toBeNull();
    jest.useRealTimers();
  });

  it('S8: the agent sign-up path lands on the application after the code sign-in', async () => {
    signInAs(['BUYER']);
    const { screen, store } = await renderApp();
    act(() => {
      store.dispatch(setPendingAction({ type: 'applyAsAgent' }));
    });
    await act(async () => {
      await store.dispatch(login({ identifier: 'b@x.com', password: 'p' }) as any);
    });
    expect(await screen.findByText('Agent application')).toBeTruthy();
  });

  it('S8: when approval adds the agent role, the app opens the agent view', async () => {
    signInAs(['BUYER']);
    const { screen, store } = await renderApp();
    await act(async () => {
      await store.dispatch(login({ identifier: 'b@x.com', password: 'p' }) as any);
    });
    expect(await screen.findByText('Buyer tabs')).toBeTruthy();
    act(() => {
      store.dispatch({
        type: fetchUser.fulfilled.type,
        payload: { id: 5, email: 'b@x.com', roles: ['BUYER', 'REALTOR'] },
      });
    });
    expect(await screen.findByText('Agent tabs')).toBeTruthy();
    expect(store.getState().auth.activeRole).toBe('realtor');
    expect(screen.queryByText('Choose a role')).toBeNull();
  });

  it('S8: coming back to the foreground re-reads the account (roles), at most once a minute', async () => {
    const { AppState } = require('react-native');
    const listeners: ((s: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_t: any, fn: any) => {
      listeners.push(fn);
      return { remove: jest.fn() } as any;
    });
    signInAs(['BUYER']);
    (AuthService.getCurrentUser as jest.Mock).mockResolvedValue({
      data: { data: { id: 5, email: 'b@x.com', roles: ['BUYER'] } },
    });
    const { store } = await renderApp();
    await act(async () => {
      await store.dispatch(login({ identifier: 'b@x.com', password: 'p' }) as any);
    });
    await act(async () => {
      listeners.forEach((fn) => fn('active'));
      listeners.forEach((fn) => fn('active'));
    });
    expect(AuthService.getCurrentUser).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
