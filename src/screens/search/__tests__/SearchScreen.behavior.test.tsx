import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useSelector } from 'react-redux';
import SearchScreen, { buildSearchParams, getSearchGridLayout } from '../SearchScreen';
import { useSearchInfiniteQuery } from '@/api/hooks/useProperties';
import { useLocalitySearch } from '@/api/hooks/useLocation';

jest.mock('react-redux', () => ({ useSelector: jest.fn(), useDispatch: () => jest.fn() }));
jest.mock('@/api/hooks/useProperties', () => ({
  useSearchInfiniteQuery: jest.fn(() => ({
    data: { items: [] },
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    fetchNextPage: jest.fn(),
    isFetchingNextPage: false,
    hasNextPage: false,
  })),
  usePropertyTypesQuery: jest.fn(() => ({ data: [] })),
}));
jest.mock('@/api/hooks/useFavorites', () => ({
  useListingHearts: jest.fn(() => ({
    showHearts: true,
    favoriteIds: new Set(),
    toggle: jest.fn(),
  })),
  useFavoriteIdsSet: jest.fn(() => ({ ids: new Set(), isLoading: false })),
  useAddFavoriteMutation: jest.fn(() => ({ isPending: false, mutate: jest.fn() })),
  useRemoveFavoriteMutation: jest.fn(() => ({ isPending: false, mutate: jest.fn() })),
}));
jest.mock('@/api/hooks/useLocation', () => ({
  useLocalitySearch: jest.fn(() => ({ data: [], isLoading: false, isFetching: false })),
}));
jest.mock('@/components/property/PropertyCard', () => () => null);
jest.mock(
  '@/components/common/AsyncBoundary',
  () =>
    ({ children }: any) =>
      children,
);

const mockUseSelector = useSelector as unknown as jest.Mock;
const mockSearchQuery = useSearchInfiniteQuery as jest.Mock;
const mockLocalitySearch = useLocalitySearch as jest.Mock;

const city = (id: number, name: string) => ({
  id,
  name,
  stateName: 'State',
  latitude: 1,
  longitude: 2,
});

describe('SearchScreen buyer refresh behavior', () => {
  let state: any;

  beforeEach(() => {
    jest.clearAllMocks();
    state = {
      location: { selectedCity: city(1, 'Old City'), selectedLocalities: [] },
      auth: { isAuthenticated: true, user: { roles: ['BUYER'] } },
    };
    mockUseSelector.mockImplementation((selector: any) => selector(state));
  });

  it('re-commits the query when the globally selected city changes', async () => {
    const screen = render(<SearchScreen navigation={{ navigate: jest.fn() }} />);
    expect(mockSearchQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ city: 'Old City' }),
      expect.objectContaining({ enabled: true }),
    );

    state = {
      ...state,
      location: { selectedCity: city(2, 'New City'), selectedLocalities: [] },
    };
    screen.rerender(<SearchScreen navigation={{ navigate: jest.fn() }} />);

    await waitFor(() =>
      expect(mockSearchQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ city: 'New City' }),
        expect.objectContaining({ enabled: true }),
      ),
    );
  });

  // The city comes from the header; the search box finds neighborhoods within it.
  it('debounces neighborhood text, then searches the picked neighborhood without opening filters', async () => {
    mockLocalitySearch.mockImplementation((_cityId: number, text: string) => ({
      data: text ? [{ id: 7, name: 'Brooklyn' }] : [],
      isLoading: false,
      isFetching: false,
    }));
    const screen = render(<SearchScreen navigation={{ navigate: jest.fn() }} />);
    const box = screen.getByPlaceholderText('Search neighborhoods…');

    fireEvent(box, 'focus');
    fireEvent.changeText(box, 'Broo');
    expect(mockLocalitySearch).toHaveBeenLastCalledWith(1, '');
    await waitFor(() => expect(mockLocalitySearch).toHaveBeenLastCalledWith(1, 'Broo'), {
      timeout: 1000,
    });

    fireEvent.press(await screen.findByText('Brooklyn'));

    expect(mockSearchQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ city: 'Old City', localities: 'Brooklyn' }),
      expect.objectContaining({ enabled: true }),
    );
    expect(screen.queryByText('Reset')).toBeNull(); // only shown in the open filter panel
  });
});

describe('SearchScreen responsive layout', () => {
  it.each([
    ['iPhone SE', 320, 2],
    ['iPhone 13', 390, 2],
    ['iPhone 15 Pro Max', 430, 2],
    ['iPad', 768, 3],
  ])('keeps cards usable on %s', (_device, width, columns) => {
    const layout = getSearchGridLayout(width);
    expect(layout.columns).toBe(columns);
    expect(layout.cardWidth).toBeGreaterThanOrEqual(138);
    expect(
      layout.cardWidth * layout.columns + layout.gap * (layout.columns - 1) + 32,
    ).toBeLessThanOrEqual(width);
  });

  it('maps filter values to the backend contract', () => {
    expect(
      buildSearchParams(
        {
          listingType: 'RENT',
          propertyTypeId: 3,
          minPrice: '1000',
          maxPrice: '5000',
          bedrooms: [2, 3],
          minBathrooms: 2,
          furnishing: 'FURNISHED',
          minArea: '800',
          maxArea: '1500',
          sortBy: 'price_asc',
        },
        ' Bengaluru ',
        ['Indiranagar'],
      ),
    ).toEqual({
      city: 'Bengaluru',
      localities: 'Indiranagar',
      listingType: 'RENT',
      propertyTypeId: 3,
      minPrice: 1000,
      maxPrice: 5000,
      minBedrooms: 2,
      maxBedrooms: 3,
      minBathrooms: 2,
      furnishedStatus: 'FURNISHED',
      minArea: 800,
      maxArea: 1500,
      sortBy: 'price',
      sortDir: 'asc',
    });
  });

  it('applies a Buy or Rent shortcut from Home, once per tap (S7)', () => {
    const navigation = { navigate: jest.fn(), setParams: jest.fn() };
    const screen = render(
      <SearchScreen
        navigation={navigation}
        route={{ params: { listingType: 'RENT', intentKey: 1 } }}
      />,
    );
    expect(mockSearchQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ city: 'Old City', listingType: 'RENT' }),
      expect.objectContaining({ enabled: true }),
    );

    screen.rerender(
      <SearchScreen
        navigation={navigation}
        route={{ params: { listingType: 'SALE', intentKey: 2 } }}
      />,
    );
    expect(mockSearchQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ listingType: 'SALE' }),
      expect.objectContaining({ enabled: true }),
    );
  });

  // The icon-only filter button had no name: screen readers (and Maestro, S18) could not find it.
  it('names the filter button and says how many filters are on', () => {
    const screen = render(
      <SearchScreen
        navigation={{ navigate: jest.fn(), setParams: jest.fn() }}
        route={{ params: { listingType: 'RENT', intentKey: 3 } }}
      />,
    );
    expect(screen.getByLabelText('Filters, 1 on')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Filters, 1 on'));
    expect(screen.getByText('Looking to')).toBeTruthy();
  });
});
