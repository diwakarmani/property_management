/** S7 guest surfaces: sign-in panels, header, sign-up paths, hearts (ADR-0008, ADR-0010 Am. 3). */
import React from 'react';
import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import authReducer, { bootstrapSession } from '@/store/slices/authSlice';
import locationReducer from '@/store/slices/locationSlice';
import GuestPrompt from '@/components/common/GuestPrompt';
import AuthCloseButton from '@/components/common/AuthCloseButton';
import FavoritesScreen from '@/screens/favorites/FavoritesScreen';
import GuestProfileScreen from '@/screens/profile/GuestProfileScreen';
import Header from '@/components/common/Header';
import RegisterScreen from '@/screens/auth/RegisterScreen';
import { useListingHearts } from '@/api/hooks/useFavorites';
import { FavoriteService } from '@/api/services/favorite.service';
import { AuthService } from '@/api/services/auth.service';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: jest.fn(),
}));
jest.mock('@/api/services/favorite.service', () => ({
  FavoriteService: {
    getFavorites: jest.fn(),
    addFavorite: jest.fn(),
    removeFavorite: jest.fn(),
  },
}));
jest.mock('@/api/services/auth.service', () => ({
  AuthService: { register: jest.fn(), sendOtp: jest.fn() },
}));
jest.mock('@/api/hooks/useNotifications', () => ({
  useUnreadCountQuery: jest.fn(() => ({ data: 0, refetch: jest.fn() })),
}));

const makeStore = (signedIn = false) => {
  const store = configureStore({
    reducer: { auth: authReducer, location: locationReducer },
    middleware: (gdm) => gdm({ serializableCheck: false }),
  });
  if (signedIn) {
    store.dispatch({
      type: bootstrapSession.fulfilled.type,
      payload: { authenticated: true, user: { id: 1, email: 'b@x.com', roles: ['BUYER'] } },
    });
  }
  return store;
};

const clients: QueryClient[] = [];
afterEach(() => {
  // Cached queries hold timers that keep Jest alive after the file finishes.
  clients.splice(0).forEach((c) => c.clear());
});

const wrap = (store: ReturnType<typeof makeStore>) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.push(client);
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <Provider store={store}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </Provider>
    </SafeAreaProvider>
  );
  return Wrapper;
};

beforeEach(() => {
  jest.clearAllMocks();
  (useNavigation as jest.Mock).mockReturnValue({ navigate: mockNavigate, goBack: jest.fn() });
});

describe('GuestPrompt', () => {
  it('Sign in opens the sheet; each sign-up path opens the form on that path', () => {
    const store = makeStore();
    const screen = render(
      <GuestPrompt icon="heart-outline" title="Save homes you like" body="b" />,
      { wrapper: wrap(store) },
    );
    fireEvent.press(screen.getByText('Sign in'));
    expect(mockNavigate).toHaveBeenLastCalledWith('Auth', { screen: 'Login' });

    fireEvent.press(screen.getByTestId('guest-signup-agent'));
    expect(mockNavigate).toHaveBeenLastCalledWith('Auth', {
      screen: 'Register',
      params: { path: 'agent' },
    });
    expect(store.getState().auth.pendingAction).toEqual({ type: 'applyAsAgent' });

    fireEvent.press(screen.getByTestId('guest-signup-buyer'));
    expect(mockNavigate).toHaveBeenLastCalledWith('Auth', {
      screen: 'Register',
      params: { path: 'buyer' },
    });
    expect(store.getState().auth.pendingAction).toBeNull();
  });
});

describe('Favorites tab', () => {
  it('shows a guest the sign-in panel and never asks the API for favorites', () => {
    const screen = render(<FavoritesScreen />, { wrapper: wrap(makeStore()) });
    expect(screen.getByTestId('favorites-guest')).toBeTruthy();
    expect(screen.getByText('Save homes you like')).toBeTruthy();
    expect(FavoriteService.getFavorites).not.toHaveBeenCalled();
  });

  it('loads saved homes for a signed-in buyer', async () => {
    (FavoriteService.getFavorites as jest.Mock).mockResolvedValue({
      data: { data: { content: [], pageNumber: 0, totalPages: 1 } },
    });
    const screen = render(<FavoritesScreen />, { wrapper: wrap(makeStore(true)) });
    expect(screen.queryByTestId('favorites-guest')).toBeNull();
    await waitFor(() => expect(FavoriteService.getFavorites).toHaveBeenCalled());
  });
});

describe('Guest profile', () => {
  it('offers sign-in and city change', () => {
    const navigation = { navigate: jest.fn() };
    const screen = render(<GuestProfileScreen navigation={navigation} />, {
      wrapper: wrap(makeStore()),
    });
    expect(screen.getByText("You're browsing as a guest")).toBeTruthy();
    expect(screen.getByText('Sign in')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('City, not chosen. Change city'));
    expect(navigation.navigate).toHaveBeenCalledWith('LocationSelection');
  });
});

describe('Header', () => {
  it('hides the notifications bell from guests', () => {
    const screen = render(<Header />, { wrapper: wrap(makeStore()) });
    expect(screen.queryByLabelText('Notifications')).toBeNull();
    expect(screen.getByLabelText('Sign in or create an account')).toBeTruthy();
  });

  it('shows it once signed in', () => {
    const screen = render(<Header />, { wrapper: wrap(makeStore(true)) });
    expect(screen.getByLabelText('Notifications')).toBeTruthy();
  });
});

describe('AuthCloseButton', () => {
  it('closes the sign-in sheet when it sits over the app', () => {
    const goBack = jest.fn();
    const navigation = { getParent: () => ({ canGoBack: () => true, goBack }) };
    const screen = render(<AuthCloseButton navigation={navigation} />, {
      wrapper: wrap(makeStore()),
    });
    fireEvent.press(screen.getByLabelText('Close'));
    expect(goBack).toHaveBeenCalled();
  });

  it('is absent when there is nothing underneath', () => {
    const navigation = { getParent: () => ({ canGoBack: () => false }) };
    const screen = render(<AuthCloseButton navigation={navigation} />, {
      wrapper: wrap(makeStore()),
    });
    expect(screen.queryByLabelText('Close')).toBeNull();
  });
});

describe('RegisterScreen sign-up paths', () => {
  it('starts on the path it was opened with and switches between the two', () => {
    const store = makeStore();
    const navigation = { navigate: jest.fn(), getParent: () => undefined };
    const screen = render(
      <RegisterScreen navigation={navigation as any} route={{ params: { path: 'agent' } }} />,
      { wrapper: wrap(store) },
    );
    expect(screen.getByText('Join as an agent')).toBeTruthy();
    // The hint states the whole password rule (it said only "Minimum 8 characters").
    expect(
      screen.getByText('At least 8 characters, with upper and lower case, a number and a symbol'),
    ).toBeTruthy();
    expect(screen.getByTestId('signup-path-agent').props.accessibilityState).toEqual({
      selected: true,
    });

    fireEvent.press(screen.getByTestId('signup-path-buyer'));
    expect(screen.queryByText('Join as an agent')).toBeNull();
    expect(screen.getAllByText('Create Account')).toHaveLength(2); // title and button
    expect(store.getState().auth.pendingAction).toBeNull();

    fireEvent.press(screen.getByTestId('signup-path-agent'));
    expect(store.getState().auth.pendingAction).toEqual({ type: 'applyAsAgent' });
  });

  it('after the form, sends a code to the new email and opens code entry (no "verify, then log in")', async () => {
    (AuthService.register as jest.Mock).mockResolvedValue({ data: { data: {} } });
    (AuthService.sendOtp as jest.Mock).mockResolvedValue({ data: { success: true } });
    const store = makeStore();
    const navigation = { navigate: jest.fn(), getParent: () => undefined };
    const screen = render(<RegisterScreen navigation={navigation as any} />, {
      wrapper: wrap(store),
    });
    fireEvent.changeText(screen.getByPlaceholderText('First name'), 'Robin');
    fireEvent.changeText(screen.getByPlaceholderText('Last name'), 'Lee');
    for (const [placeholder, value] of Object.entries(REGISTER_VALUES)) {
      fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);
    }
    await act(async () => {
      const buttons = screen.getAllByText('Create Account');
      fireEvent.press(buttons[buttons.length - 1]);
    });

    await waitFor(() => expect(AuthService.register).toHaveBeenCalled());
    await waitFor(() =>
      expect(AuthService.sendOtp).toHaveBeenCalledWith({ identifier: 'robin@example.com' }),
    );
    expect(navigation.navigate).toHaveBeenCalledWith('OTPVerification', {
      identifier: 'robin@example.com',
    });
  });
});

describe('useListingHearts', () => {
  it('guest: hearts show, a tap remembers the save and opens sign-in, nothing is sent', () => {
    const store = makeStore();
    const { result } = renderHook(() => useListingHearts(), { wrapper: wrap(store) });
    expect(result.current.showHearts).toBe(true);
    act(() => result.current.toggle(30));
    expect(store.getState().auth.pendingAction).toEqual({ type: 'favorite', propertyId: 30 });
    expect(mockNavigate).toHaveBeenCalledWith('Auth', { screen: 'Login' });
    expect(FavoriteService.addFavorite).not.toHaveBeenCalled();
    expect(FavoriteService.getFavorites).not.toHaveBeenCalled();
  });

  it('buyer: a tap saves straight away', async () => {
    (FavoriteService.getFavorites as jest.Mock).mockResolvedValue({
      data: { data: { content: [] } },
    });
    (FavoriteService.addFavorite as jest.Mock).mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useListingHearts(), { wrapper: wrap(makeStore(true)) });
    await waitFor(() => expect(result.current.busy).toBe(false));
    await act(async () => {
      result.current.toggle(30);
    });
    await waitFor(() => expect(FavoriteService.addFavorite).toHaveBeenCalledWith(30));
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

const REGISTER_VALUES: Record<string, string> = {
  'Enter your email': 'robin@example.com',
  'Enter local number': '512 555 0100',
  'Create a strong password': 'Str0ng!Pass',
};
