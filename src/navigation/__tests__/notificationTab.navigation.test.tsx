import React from 'react';
import { Text, View } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import Header from '@/components/common/Header';
import NotificationsScreen from '@/screens/profile/NotificationsScreen';
import axiosClient from '@/api/client/axiosClient';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const EmptyScreen = ({ label }: { label: string }) => <Text>{label} content</Text>;

const ProfileStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="ProfileMain">{() => <EmptyScreen label="Profile" />}</Stack.Screen>
  </Stack.Navigator>
);

const Tabs = () => (
  <Tab.Navigator screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Home" component={Home} />
    <Tab.Screen name="Search">{() => <EmptyScreen label="Search" />}</Tab.Screen>
    <Tab.Screen name="Favorites">{() => <EmptyScreen label="Favorites" />}</Tab.Screen>
    <Tab.Screen name="Profile" component={ProfileStack} />
  </Tab.Navigator>
);

const Home = () => (
  <View>
    <Header />
    <Text>Home content</Text>
  </View>
);

const store = configureStore({
  reducer: {
    auth: () => ({ isAuthenticated: true, user: { roles: ['BUYER'] } }),
    location: () => ({ selectedCity: { name: 'Austin' } }),
  },
});

const renderTabs = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>
          {/* Same shape as AppNavigator: Notifications sits on the root stack, above the tabs. */}
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainApp" component={Tabs} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </QueryClientProvider>
    </Provider>,
  );
};

describe('notification navigation — Notifications lives on the root stack', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    jest.useFakeTimers();
    mock = new MockAdapter(axiosClient);
    mock.onGet('/api/notifications/unread-count').reply(200, { success: true, data: { count: 0 } });
  });

  afterEach(() => {
    act(() => jest.runOnlyPendingTimers());
    jest.useRealTimers();
    mock.restore();
  });

  it.each([
    ['empty', [], "You're all caught up — no notifications yet."],
    [
      'populated',
      [{ id: 1, title: 'New inquiry', body: 'A buyer contacted you', read: false }],
      'New inquiry',
    ],
  ])(
    'opens over the tabs and returns to them for the %s state',
    async (_state, notifications, expectedText) => {
      mock.onGet('/api/notifications').reply(200, {
        success: true,
        data: { content: notifications },
      });
      const screen = renderTabs();

      act(() => jest.runOnlyPendingTimers());

      fireEvent.press(await screen.findByLabelText('Notifications'));
      act(() => jest.runOnlyPendingTimers());
      await waitFor(() => expect(screen.getByText(expectedText as string)).toBeTruthy());

      expect(screen.getByText('Notifications')).toBeTruthy();
      // Full-screen over the tabs, as in the app; Back returns to the tab the user came from.
      expect(screen.queryByText('Home content')).toBeNull();

      fireEvent.press(screen.getByLabelText('Back'));
      act(() => jest.runOnlyPendingTimers());
      await waitFor(() => expect(screen.getByText('Home content')).toBeTruthy());
      expect(screen.getByText('Home')).toBeTruthy();
      expect(screen.getByText('Search')).toBeTruthy();
      expect(screen.getByText('Favorites')).toBeTruthy();
      expect(screen.getByText('Profile')).toBeTruthy();
    },
  );
});
