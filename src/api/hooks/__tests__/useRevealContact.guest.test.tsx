import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import MockAdapter from 'axios-mock-adapter';
import axiosClient from '@/api/client/axiosClient';
import { useRevealContactMutation } from '@/api/hooks/useProperties';

const wrap = (isAuthenticated: boolean) => {
  const store = configureStore({ reducer: { auth: () => ({ isAuthenticated }) } });
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  return ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Provider>
  );
};

describe('useRevealContactMutation', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(axiosClient);
  });
  afterEach(() => mock.restore());

  it('guest: reads the agent contact from the public route (ADR-0007 Am. 2)', async () => {
    mock.onPost('/api/public/properties/30/contact').reply(200, {
      success: true,
      data: { agentId: 18, agentName: 'Arun Kapoor', phone: '+15125550100', email: 'a@x.com' },
    });
    const { result } = renderHook(() => useRevealContactMutation(), { wrapper: wrap(false) });
    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync(30);
    });
    expect(data).toEqual({
      phone: '+15125550100',
      email: 'a@x.com',
      ownerName: 'Arun Kapoor',
      alreadyContacted: false,
    });
    expect(mock.history.post.map((r) => r.url)).toEqual(['/api/public/properties/30/contact']);
  });

  it('signed in: keeps the account reveal route', async () => {
    mock.onPost(/\/api\/properties\/30\/.*/).reply(200, {
      success: true,
      data: { phone: '+1', email: 'e', ownerName: 'A', alreadyContacted: true },
    });
    const { result } = renderHook(() => useRevealContactMutation(), { wrapper: wrap(true) });
    await act(async () => {
      await result.current.mutateAsync(30);
    });
    expect(mock.history.post[0].url).not.toContain('/api/public/');
  });
});
