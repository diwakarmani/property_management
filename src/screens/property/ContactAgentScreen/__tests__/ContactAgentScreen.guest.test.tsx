/** S8: guests message an agent through the public route (ADR-0007 Am. 2). */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import authReducer, { bootstrapSession } from '@/store/slices/authSlice';
import ContactAgentScreen from '../index';
import { PublicService } from '@/api/services/public.service';
import { InquiryService } from '@/api/services/inquiry.service';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: jest.fn(),
  useRoute: jest.fn(),
}));
jest.mock('@/api/services/public.service', () => ({
  ...jest.requireActual('@/api/services/public.service'),
  PublicService: { guestInquiry: jest.fn(), guestContact: jest.fn() },
}));
jest.mock('@/api/services/inquiry.service', () => ({ InquiryService: { create: jest.fn() } }));

const goBack = jest.fn();
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const renderAs = (signedIn: boolean) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  if (signedIn) {
    store.dispatch({
      type: bootstrapSession.fulfilled.type,
      payload: {
        authenticated: true,
        user: {
          id: 3,
          email: 'b@x.com',
          phone: '+15125550111',
          firstName: 'Bea',
          lastName: 'Buyer',
          roles: ['BUYER'],
        },
      },
    });
  }
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Provider store={store}>
        <ContactAgentScreen />
      </Provider>
    </SafeAreaProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  (useNavigation as jest.Mock).mockReturnValue({ goBack, navigate: jest.fn() });
  (useRoute as jest.Mock).mockReturnValue({
    params: { propertyId: 30, propertyTitle: '3 Bed Penthouse in Zilker' },
  });
});

describe('ContactAgentScreen', () => {
  it('guest: sends to the public route with a normalised phone, then shows "Message sent"', async () => {
    (PublicService.guestInquiry as jest.Mock).mockResolvedValue({
      data: { data: { received: true } },
    });
    const screen = renderAs(false);
    fireEvent.changeText(screen.getByPlaceholderText('Full name'), 'Gina Guest');
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), ' Gina@Example.com ');
    fireEvent.changeText(screen.getByPlaceholderText('Phone number'), '+1 (512) 555-0199');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Send inquiry'));
    });

    expect(PublicService.guestInquiry).toHaveBeenCalledWith(30, {
      name: 'Gina Guest',
      email: 'gina@example.com',
      phone: '+15125550199',
      message: 'Hi, I\'m interested in "3 Bed Penthouse in Zilker". Please share more details.',
    });
    expect(InquiryService.create).not.toHaveBeenCalled();
    expect(await screen.findByTestId('guest-inquiry-sent')).toBeTruthy();
    expect(
      screen.getByText('The agent will reply to gina@example.com. We also sent you a copy.'),
    ).toBeTruthy();
    fireEvent.press(screen.getByText('Back to the listing'));
    expect(goBack).toHaveBeenCalled();
  });

  it('guest: a refused send (limit, closed listing) keeps the form so nothing typed is lost', async () => {
    (PublicService.guestInquiry as jest.Mock).mockRejectedValue(new Error('429'));
    const screen = renderAs(false);
    fireEvent.changeText(screen.getByPlaceholderText('Full name'), 'Gina');
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'g@example.com');
    fireEvent.changeText(screen.getByPlaceholderText('Phone number'), '512 555 0100');
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Send inquiry'));
    });
    await waitFor(() => expect(screen.getByText('Send Inquiry')).toBeTruthy());
    expect(screen.queryByTestId('guest-inquiry-sent')).toBeNull();
    expect(screen.getByDisplayValue('Gina')).toBeTruthy();
  });

  // Tester suggestion 10 (ADR-0007 Am. 3).
  it.each([false, true])(
    'signed in %s: nothing is sent without a usable phone',
    async (signedIn) => {
      const screen = renderAs(signedIn);
      fireEvent.changeText(screen.getByPlaceholderText('Full name'), 'Gina');
      fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'g@example.com');
      fireEvent.changeText(screen.getByPlaceholderText('Phone number'), '');
      const send = () => screen.getByLabelText('Send inquiry');
      expect(send().props.accessibilityState).toMatchObject({ disabled: true });
      expect(screen.getByText('Phone *')).toBeTruthy();

      const field = screen.getByPlaceholderText('Phone number');
      fireEvent.changeText(field, '555-0100');
      fireEvent(field, 'blur');
      expect(screen.getByText('Enter a phone number with 10 to 15 digits')).toBeTruthy();
      await act(async () => {
        fireEvent.press(send());
      });
      expect(InquiryService.create).not.toHaveBeenCalled();
      expect(PublicService.guestInquiry).not.toHaveBeenCalled();

      fireEvent.changeText(field, '512 555 0100');
      expect(screen.queryByText('Enter a phone number with 10 to 15 digits')).toBeNull();
      expect(send().props.accessibilityState).toMatchObject({ disabled: false });
    },
  );

  it('signed in: uses the account route (tracked, rateable) and goes back', async () => {
    (InquiryService.create as jest.Mock).mockResolvedValue({ data: {} });
    const screen = renderAs(true);
    expect(screen.getByDisplayValue('Bea Buyer')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Send inquiry'));
    });
    expect(InquiryService.create).toHaveBeenCalledWith(
      expect.objectContaining({ propertyId: 30, email: 'b@x.com', phone: '+15125550111' }),
    );
    expect(PublicService.guestInquiry).not.toHaveBeenCalled();
    expect(goBack).toHaveBeenCalled();
  });
});
