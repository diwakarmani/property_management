import React from 'react';
import { ScrollView } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import MyListingsScreen from '../MyListingsScreen';
import {
  useMyListingsInfiniteQuery,
  usePublishPropertyMutation,
  useRequestDeletionMutation,
} from '@/api/hooks/useProperties';

jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/api/hooks/useProperties', () => ({
  useMyListingsInfiniteQuery: jest.fn(),
  useRequestDeletionMutation: jest.fn(),
  usePublishPropertyMutation: jest.fn(),
}));

const mockListings = useMyListingsInfiniteQuery as jest.MockedFunction<
  typeof useMyListingsInfiniteQuery
>;
const mockRequestDeletion = useRequestDeletionMutation as jest.MockedFunction<
  typeof useRequestDeletionMutation
>;
const mockPublish = usePublishPropertyMutation as jest.MockedFunction<
  typeof usePublishPropertyMutation
>;

const listing = (id: number, title: string, status: string) => ({
  id,
  title,
  status,
  price: 500000,
  city: 'Austin',
  listingType: 'SALE',
  images: [],
});

const renderWith = (items: unknown[]) => {
  mockListings.mockReturnValue({
    data: { items, pages: [], pageParams: [], hasMore: false },
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    isFetching: false,
    fetchNextPage: jest.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  } as any);
  mockRequestDeletion.mockReturnValue({ mutate: jest.fn() } as any);
  mockPublish.mockReturnValue({ mutate: jest.fn() } as any);
  return render(
    <MyListingsScreen
      navigation={{ navigate: jest.fn(), canGoBack: () => false, goBack: jest.fn() }}
    />,
  );
};

describe('MyListingsScreen status filters', () => {
  it('keeps every filter reachable in a horizontal strip', () => {
    const screen = renderWith([]);
    const strip = screen.UNSAFE_getAllByType(ScrollView).find((view) => view.props.horizontal);

    expect(strip).toBeDefined();
    expect(strip?.props.showsHorizontalScrollIndicator).toBe(false);
    for (const label of [
      'All',
      'Active',
      'Draft',
      'Pending',
      'Delete Req.',
      'Sold',
      'Rented',
      'Removed',
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }

    fireEvent.press(screen.getByText('Pending'));
    expect(screen.getByText('No pending listings')).toBeTruthy();
  });

  it('shows only the listings in the chosen status', () => {
    const screen = renderWith([
      listing(1, 'Lake House', 'ACTIVE'),
      listing(2, 'Unfinished Loft', 'DRAFT'),
    ]);
    expect(screen.getByText('Lake House')).toBeTruthy();
    expect(screen.getByText('Unfinished Loft')).toBeTruthy();

    fireEvent.press(screen.getAllByText('Draft')[0]); // the chip; the card shows a Draft badge too

    expect(screen.getByText('Unfinished Loft')).toBeTruthy();
    expect(screen.queryByText('Lake House')).toBeNull();
  });

  // S17, seen on the phone: a draft with no neighborhood read ", Austin".
  it('shows the place without a stray comma when the neighborhood is missing', () => {
    const screen = renderWith([
      listing(1, 'No Area Yet', 'DRAFT'),
      { ...listing(2, 'Zilker Flat', 'ACTIVE'), locality: 'Zilker' },
    ]);
    expect(screen.getByText('Austin')).toBeTruthy();
    expect(screen.getByText('Zilker, Austin')).toBeTruthy();
    expect(screen.queryByText(/^, /)).toBeNull();
  });
});
