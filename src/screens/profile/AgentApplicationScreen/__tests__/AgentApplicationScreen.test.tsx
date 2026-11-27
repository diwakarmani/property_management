/** S8: apply to become an agent (ADR-0004). */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import authReducer, { bootstrapSession } from '@/store/slices/authSlice';
import AgentApplicationScreen from '../index';
import { AgentApplicationService } from '@/api/services/agentApplication.service';
import { AuthService } from '@/api/services/auth.service';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, []),
}));
jest.mock('@/api/services/agentApplication.service', () => ({
  ...jest.requireActual('@/api/services/agentApplication.service'),
  AgentApplicationService: { mine: jest.fn(), apply: jest.fn() },
}));
jest.mock('@/api/services/auth.service', () => ({
  AuthService: { getCurrentUser: jest.fn() },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

const renderWith = (roles: string[], applications: unknown[]) => {
  (AgentApplicationService.mine as jest.Mock).mockResolvedValue({ data: { data: applications } });
  (AuthService.getCurrentUser as jest.Mock).mockResolvedValue({
    data: { data: { id: 7, email: 'b@x.com', roles } },
  });
  const store = configureStore({
    reducer: { auth: authReducer },
    middleware: (gdm) => gdm({ serializableCheck: false }),
  });
  store.dispatch({
    type: bootstrapSession.fulfilled.type,
    payload: { authenticated: true, user: { id: 7, email: 'b@x.com', roles } },
  });
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  clients.push(client);
  const navigation = { goBack: jest.fn(), navigate: jest.fn() };
  const screen = render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <AgentApplicationScreen navigation={navigation} />
        </QueryClientProvider>
      </Provider>
    </SafeAreaProvider>,
  );
  return { screen, store, navigation };
};

beforeEach(() => jest.clearAllMocks());

describe('AgentApplicationScreen', () => {
  it('never applied: shows the form; required fields are checked before sending', async () => {
    const { screen } = renderWith(['BUYER'], []);
    expect(await screen.findByTestId('application-form')).toBeTruthy();
    fireEvent.press(screen.getByText('Send application'));
    expect(screen.getByText('Enter your real estate license number.')).toBeTruthy();
    expect(screen.getByText('Choose the state that issued your license.')).toBeTruthy();
    expect(screen.getByText('Enter your brokerage.')).toBeTruthy();
    expect(AgentApplicationService.apply).not.toHaveBeenCalled();
  });

  it('sends a trimmed application with the chosen state, then shows "In review"', async () => {
    const { screen } = renderWith(['BUYER'], []);
    await screen.findByTestId('application-form');
    fireEvent.changeText(screen.getByPlaceholderText('License number'), ' TX-778899 ');
    fireEvent.press(screen.getByTestId('license-state'));
    fireEvent.press(screen.getByText('Arizona'));
    fireEvent.changeText(screen.getByPlaceholderText('Brokerage'), 'Lone Star Realty');
    fireEvent.changeText(screen.getByPlaceholderText('0'), '7');
    const pending = {
      id: 1,
      status: 'PENDING',
      licenseNumber: 'TX-778899',
      licenseState: 'AZ',
      brokerageName: 'Lone Star Realty',
      createdAt: '2026-11-10T10:00:00',
    };
    (AgentApplicationService.apply as jest.Mock).mockResolvedValue({ data: { data: pending } });
    (AgentApplicationService.mine as jest.Mock).mockResolvedValue({ data: { data: [pending] } });
    await act(async () => {
      fireEvent.press(screen.getByText('Send application'));
    });
    expect(AgentApplicationService.apply).toHaveBeenCalledWith({
      licenseNumber: 'TX-778899',
      licenseState: 'AZ',
      brokerageName: 'Lone Star Realty',
      yearsExperience: 7,
      serviceAreas: undefined,
      bio: undefined,
    });
    expect(await screen.findByTestId('application-pending')).toBeTruthy();
    expect(screen.getByText('TX-778899 (AZ)')).toBeTruthy();
  });

  it('rejected: shows the reason and the form filled with the last answers', async () => {
    const { screen } = renderWith(
      ['BUYER'],
      [
        {
          id: 2,
          status: 'REJECTED',
          licenseNumber: 'TX-1',
          licenseState: 'TX',
          brokerageName: 'Old Brokerage',
          rejectionReason: 'License number not found',
          reviewedAt: '2026-11-09T10:00:00',
        },
      ],
    );
    expect(await screen.findByText(/Reason: License number not found/)).toBeTruthy();
    expect(screen.getByDisplayValue('Old Brokerage')).toBeTruthy();
    expect(screen.getByLabelText('License state, Texas')).toBeTruthy();
  });

  it('already an agent: offers the agent view', async () => {
    const { screen, store } = renderWith(['BUYER', 'REALTOR'], []);
    expect(await screen.findByTestId('application-approved')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Open the agent view'));
    });
    await waitFor(() => expect(store.getState().auth.activeRole).toBe('realtor'));
  });
});
