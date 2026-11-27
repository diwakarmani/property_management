import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import PropertyDetailScreen from '../index';
import { usePropertyQuery, useRevealContactMutation } from '@/api/hooks/useProperties';
import {
  useFavoriteCheckQuery,
  useAddFavoriteMutation,
  useRemoveFavoriteMutation,
} from '@/api/hooks/useFavorites';
import { useRealtorProfileQuery } from '@/api/hooks/useStats';

jest.mock('@react-navigation/native', () => ({
  useRoute: jest.fn(),
  useNavigation: jest.fn(),
  useFocusEffect: jest.fn(),
}));
const mockDispatch = jest.fn();
jest.mock('react-redux', () => ({ useSelector: jest.fn(), useDispatch: () => mockDispatch }));
jest.mock('@/api/hooks/useProperties', () => ({
  usePropertyQuery: jest.fn(),
  useRevealContactMutation: jest.fn(),
}));
jest.mock('@/api/hooks/useFavorites', () => ({
  useFavoriteCheckQuery: jest.fn(),
  useAddFavoriteMutation: jest.fn(),
  useRemoveFavoriteMutation: jest.fn(),
}));
jest.mock('@/api/hooks/useStats', () => ({
  useRealtorProfileQuery: jest.fn(),
}));
jest.mock('@/components/common/AsyncBoundary', () => {
  const { View } = require('react-native');
  return ({ children }: any) => <View>{children}</View>;
});
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const BASE_PROPERTY = {
  id: 5,
  title: 'Luxury Villa',
  description: 'A beautiful villa.',
  ownerId: 10,
  ownerName: 'John Owner',
  ownerIsRealtor: false,
  listingType: 'SALE',
  price: 2500000,
  locality: 'Koramangala',
  city: 'Bangalore',
  state: 'Karnataka',
  status: 'ACTIVE',
  isVerified: false,
  isFeatured: false,
  isPremium: false,
  images: [],
  amenities: [],
  viewCount: 120,
  shortlistCount: 45,
  inquiryCount: 8,
};

const navigate = jest.fn();
const addMutate = jest.fn();

const setupGuest = () => {
  (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
    selector({ auth: { isAuthenticated: false, user: null, activeRole: null } }),
  );
  (useRoute as jest.Mock).mockReturnValue({ params: { id: 5 } });
  (useNavigation as jest.Mock).mockReturnValue({ navigate, goBack: jest.fn() });
  (useFavoriteCheckQuery as jest.Mock).mockReturnValue({ data: undefined, isLoading: false });
  (useAddFavoriteMutation as jest.Mock).mockReturnValue({ mutate: addMutate, isPending: false });
  (useRemoveFavoriteMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
  (useRealtorProfileQuery as jest.Mock).mockReturnValue({ data: undefined });
  (useRevealContactMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
  (usePropertyQuery as jest.Mock).mockReturnValue({
    data: { ...BASE_PROPERTY, ownerPhoneMasked: '+1 512 *** **00' },
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  });
};

describe('PropertyDetailScreen as a guest (S7, S8: ADR-0010 Am. 3, ADR-0007 Am. 2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupGuest();
  });

  it('shows the heart and never asks the API whether a guest saved it', () => {
    const screen = render(<PropertyDetailScreen />);
    expect(screen.getAllByLabelText('Add to favorites').length).toBeGreaterThan(0);
    expect(useFavoriteCheckQuery).toHaveBeenCalledWith(5, false);
  });

  it('heart opens the sign-in sheet and remembers the save, without calling the API', () => {
    const screen = render(<PropertyDetailScreen />);
    fireEvent.press(screen.getAllByLabelText('Add to favorites')[0]);
    expect(addMutate).not.toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'auth/setPendingAction',
      payload: { type: 'favorite', propertyId: 5 },
    });
    expect(navigate).toHaveBeenCalledWith('Auth', { screen: 'Login' });
  });

  it('Send Enquiry opens the message form straight away, no sign-in (ADR-0007 Am. 2)', () => {
    const screen = render(<PropertyDetailScreen />);
    fireEvent.press(screen.getByText('Send Enquiry'));
    expect(navigate).toHaveBeenCalledWith('ContactAgent', {
      propertyId: 5,
      propertyTitle: 'Luxury Villa',
    });
    expect(navigate).not.toHaveBeenCalledWith('Auth', expect.anything());
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('the masked phone opens the contact reveal for guests too, without sign-in', () => {
    const screen = render(<PropertyDetailScreen />);
    fireEvent.press(screen.getByText('+1 512 *** **00'));
    expect(screen.getByText('View Contact Details?')).toBeTruthy();
    expect(screen.getByText("You're about to see the agent's contact details for")).toBeTruthy();
    expect(navigate).not.toHaveBeenCalledWith('Auth', expect.anything());
  });

  it('does not call an agent "Unverified" when the public profile does not say (guests)', () => {
    (usePropertyQuery as jest.Mock).mockReturnValue({
      data: { ...BASE_PROPERTY, ownerIsRealtor: true, ownerId: 18 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    });
    (useRealtorProfileQuery as jest.Mock).mockReturnValue({
      data: { id: 18, name: 'Arun Kapoor', ratingCount: 0, activeListingsCount: 3 },
    });
    const screen = render(<PropertyDetailScreen />);
    expect(screen.getByText('Identity')).toBeTruthy();
    expect(screen.queryByText('Unverified')).toBeNull();
    expect(useRealtorProfileQuery).toHaveBeenCalledWith(18);
  });

  it('reveal for a guest shows Call and Email; Email opens the mail app (ADR-0007)', () => {
    const { Linking } = require('react-native');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    (useRevealContactMutation as jest.Mock).mockReturnValue({
      isPending: false,
      mutate: (_id: number, opts: { onSuccess: (d: unknown) => void }) =>
        opts.onSuccess({
          phone: '+15125550100',
          email: 'arun@example.com',
          ownerName: 'Arun Kapoor',
          alreadyContacted: false,
        }),
    });
    const screen = render(<PropertyDetailScreen />);
    fireEvent.press(screen.getByText('+1 512 *** **00'));
    fireEvent.press(screen.getByText('Reveal Contact'));
    expect(screen.getByLabelText('Call +15125550100')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Email arun@example.com'));
    expect(openURL).toHaveBeenCalledWith('mailto:arun@example.com?subject=Luxury%20Villa');
    openURL.mockRestore();
  });
});
