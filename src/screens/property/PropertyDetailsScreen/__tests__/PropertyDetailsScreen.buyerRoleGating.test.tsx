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
jest.mock('react-redux', () => ({ useSelector: jest.fn(), useDispatch: () => jest.fn() }));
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

const setupMocks = (roles: string[], activeRole: string | null = null) => {
  (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
    selector({
      auth: { isAuthenticated: true, user: { roles }, activeRole },
    }),
  );
  (useRoute as jest.Mock).mockReturnValue({ params: { id: 5 } });
  (useNavigation as jest.Mock).mockReturnValue({ navigate: jest.fn(), goBack: jest.fn() });
  (useFavoriteCheckQuery as jest.Mock).mockReturnValue({ data: false, isLoading: false });
  (useAddFavoriteMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
  (useRemoveFavoriteMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
  (useRealtorProfileQuery as jest.Mock).mockReturnValue({ data: undefined });
  (useRevealContactMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
  (usePropertyQuery as jest.Mock).mockReturnValue({
    data: BASE_PROPERTY,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  });
};

describe('PropertyDetailScreen — buyer-role gating for dual-role accounts (Bug 11)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the favorite/contact controls for an old BUYER+SELLER account (SELLER retired)', () => {
    setupMocks(['BUYER', 'SELLER'], 'buyer');
    const screen = render(<PropertyDetailScreen />);

    expect(screen.getByLabelText('Add to favorites')).toBeTruthy();
    expect(useFavoriteCheckQuery).toHaveBeenCalledWith(5, true);
  });

  it('shows the favorite/contact controls for a BUYER+REALTOR account even while activeRole is "realtor"', () => {
    setupMocks(['BUYER', 'REALTOR'], 'realtor');
    const screen = render(<PropertyDetailScreen />);

    expect(screen.getByLabelText('Add to favorites')).toBeTruthy();
  });

  it('shows them for an old account that holds only SELLER (tester bug: everything blocked)', () => {
    setupMocks(['SELLER'], null);
    const screen = render(<PropertyDetailScreen />);

    expect(screen.getByLabelText('Add to favorites')).toBeTruthy();
    expect(screen.getByText('Send Enquiry')).toBeTruthy();
  });

  it('still hides the favorite control for an agent without the BUYER role', () => {
    setupMocks(['REALTOR'], 'realtor');
    const screen = render(<PropertyDetailScreen />);

    expect(screen.queryByLabelText('Add to favorites')).toBeNull();
    expect(useFavoriteCheckQuery).toHaveBeenCalledWith(5, false);
  });
});

describe('PropertyDetailScreen — self-inquiry guard (net-new)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hides the contact footer when the current user owns the listing', () => {
    (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({
        auth: {
          isAuthenticated: true,
          user: { id: 10, roles: ['BUYER', 'REALTOR'] },
          activeRole: 'realtor',
        },
      }),
    );
    (useRoute as jest.Mock).mockReturnValue({ params: { id: 5 } });
    (useNavigation as jest.Mock).mockReturnValue({ navigate: jest.fn(), goBack: jest.fn() });
    (useFavoriteCheckQuery as jest.Mock).mockReturnValue({ data: false, isLoading: false });
    (useAddFavoriteMutation as jest.Mock).mockReturnValue({ mutate: jest.fn(), isPending: false });
    (useRemoveFavoriteMutation as jest.Mock).mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    (useRealtorProfileQuery as jest.Mock).mockReturnValue({ data: undefined });
    (useRevealContactMutation as jest.Mock).mockReturnValue({
      mutate: jest.fn(),
      isPending: false,
    });
    (usePropertyQuery as jest.Mock).mockReturnValue({
      data: { ...BASE_PROPERTY, ownerId: 10 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    });

    const screen = render(<PropertyDetailScreen />);

    expect(screen.queryByText('Send Enquiry')).toBeNull();
  });
});

describe('PropertyDetailScreen — sold homes and homeowners', () => {
  beforeEach(() => jest.clearAllMocks());

  const withProperty = (change: object) => {
    setupMocks(['BUYER'], 'buyer');
    (usePropertyQuery as jest.Mock).mockReturnValue({
      data: { ...BASE_PROPERTY, ...change },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    });
  };

  it.each([
    ['SOLD', 'This home is sold. It is no longer taking enquiries.', 'SOLD'],
    ['RENTED', 'This home is rented. It is no longer taking enquiries.', 'RENTED'],
  ])('a %s home says so and offers no way to enquire', (status, message, badge) => {
    withProperty({ status });
    const screen = render(<PropertyDetailScreen />);

    expect(screen.getByText(new RegExp(message.split('.')[0]))).toBeTruthy();
    expect(screen.getByText(badge)).toBeTruthy();
    expect(screen.queryByText('Send Enquiry')).toBeNull();
    expect(screen.queryByText(/Own this home/)).toBeNull();
  });

  it('lets a homeowner tell the agent, as a prefilled enquiry', () => {
    withProperty({});
    const navigate = jest.fn();
    (useNavigation as jest.Mock).mockReturnValue({ navigate, goBack: jest.fn() });
    const screen = render(<PropertyDetailScreen />);

    fireEvent.press(screen.getByText('Tell the agent it was sold, rented or should come down'));

    expect(navigate).toHaveBeenCalledWith('ContactAgent', {
      propertyId: 5,
      propertyTitle: 'Luxury Villa',
      ownerNote: true,
    });
  });
});
