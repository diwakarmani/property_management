import React from 'react';
import { Alert, ScrollView } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import MyListingsScreen from '../MyListingsScreen';
import {
  useMyListingsInfiniteQuery,
  usePublishPropertyMutation,
  useRequestDeletionMutation,
  useCloseListingMutation,
} from '@/api/hooks/useProperties';

jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/api/hooks/useProperties', () => ({
  useMyListingsInfiniteQuery: jest.fn(),
  useRequestDeletionMutation: jest.fn(),
  usePublishPropertyMutation: jest.fn(),
  useCloseListingMutation: jest.fn(),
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

const closeMutate = jest.fn();
const publishMutate = jest.fn();

const listing = (id: number, title: string, status: string, listingType = 'SALE') => ({
  id,
  title,
  status,
  price: 500000,
  city: 'Austin',
  listingType,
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
  mockPublish.mockReturnValue({ mutate: publishMutate } as any);
  (useCloseListingMutation as jest.Mock).mockReturnValue({ mutate: closeMutate });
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
      'Off market',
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

describe('MyListingsScreen closing a listing (ADR-0005 Amendment 5)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('marks a home sold only after the agent confirms', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const screen = renderWith([listing(1, 'Lake House', 'ACTIVE')]);

    fireEvent.press(screen.getByText('Mark as sold'));
    expect(closeMutate).not.toHaveBeenCalled();
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('Mark as sold?');
    buttons!.find((b) => b.text === 'Mark as sold')!.onPress!();

    expect(closeMutate).toHaveBeenCalledWith({ id: 1, status: 'SOLD' }, expect.anything());
  });

  it('offers "rented" for a rental', () => {
    const screen = renderWith([listing(1, 'Loft', 'ACTIVE', 'RENT')]);
    expect(screen.getByText('Mark as rented')).toBeTruthy();
    expect(screen.queryByText('Mark as sold')).toBeNull();
  });

  it('lists a sold home again, and a draft has no closing actions', () => {
    const sold = renderWith([listing(1, 'Lake House', 'SOLD')]);
    fireEvent.press(sold.getByText('List again'));
    expect(publishMutate).toHaveBeenCalledWith(1, expect.anything());

    const draft = renderWith([listing(2, 'Draft Home', 'DRAFT')]);
    expect(draft.queryByText('Take off market')).toBeNull();
    expect(draft.getByLabelText('Request deletion')).toBeTruthy();
  });
});
