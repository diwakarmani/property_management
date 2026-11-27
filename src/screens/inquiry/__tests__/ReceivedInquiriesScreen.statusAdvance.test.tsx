import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import axiosClient from '@/api/client/axiosClient';
import { samples } from '@/api/contract/samples';
import { sampleErrors } from '@/api/contract/validateSample';
import ReceivedInquiriesScreen from '../ReceivedInquiriesScreen';

let mockAxios: MockAdapter;

const makeWrapper = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const inquiry = {
  id: 1,
  propertyId: 10,
  propertyTitle: 'Sea View Apartment',
  name: 'John Buyer',
  email: 'john@example.com',
  phone: '+1555000001',
  message: 'I am interested in this property.',
  status: 'NEW',
  createdAt: '2026-06-01T10:00:00Z',
};

// Shaped like the real page response, and checked against the spec (ADR-0011).
const receivedPage = { ...samples.inquiryPage, content: [inquiry] };

describe('ReceivedInquiriesScreen — status advance UX (Bug 36)', () => {
  beforeEach(() => {
    mockAxios = new MockAdapter(axiosClient);
    mockAxios.onGet('/api/inquiries/received').reply(200, {
      success: true,
      data: receivedPage,
    });
  });
  afterEach(() => mockAxios.restore());

  it('mocks a response the backend could send', () => {
    expect(sampleErrors('PageResponseInquiryDTO', receivedPage)).toEqual([]);
  });

  it('renders a non-interactive status badge alongside a distinct advance button', async () => {
    const Wrapper = makeWrapper();
    const screen = render(<ReceivedInquiriesScreen />, { wrapper: Wrapper });

    await waitFor(() => expect(screen.getByText('New')).toBeTruthy());

    const advanceBtn = screen.getByLabelText('Mark as Contacted');
    expect(advanceBtn).toBeTruthy();

    const statusText = screen.getByText('New');
    const parent = statusText.parent;
    expect(parent?.props?.accessibilityRole).not.toBe('button');
    expect(parent?.props?.onPress).toBeUndefined();
  });

  it('fires the update mutation when the advance button is pressed', async () => {
    mockAxios.onPatch('/api/inquiries/1/status').reply(200, {
      success: true,
      data: { ...inquiry, status: 'CONTACTED' },
    });

    const Wrapper = makeWrapper();
    const screen = render(<ReceivedInquiriesScreen />, { wrapper: Wrapper });

    await waitFor(() => expect(screen.getByText('New')).toBeTruthy());

    fireEvent.press(screen.getByLabelText('Mark as Contacted'));

    await waitFor(() =>
      expect(
        mockAxios.history.patch.some(
          (r) => r.url === '/api/inquiries/1/status' && r.params?.status === 'CONTACTED',
        ),
      ).toBe(true),
    );
  });

  it('does NOT fire a mutation when the status badge text is pressed', async () => {
    const Wrapper = makeWrapper();
    const screen = render(<ReceivedInquiriesScreen />, { wrapper: Wrapper });

    await waitFor(() => expect(screen.getByText('New')).toBeTruthy());

    fireEvent.press(screen.getByText('New'));

    expect(mockAxios.history.patch).toHaveLength(0);
  });
});
