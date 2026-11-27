/** Tester bugs 6, 7 and 8 (ADR-0019). */
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useSelector } from 'react-redux';

import CreateListingScreen from '../CreateListingScreen';
import { buildReview } from '../CreateListingScreen/review';
import { PropertyService } from '@/api/services/property.service';
import { LocationService } from '@/api/services/location.service';
import { queryKeys } from '@/api/queryClient';

jest.mock('react-redux', () => ({ useSelector: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/api/services/property.service', () => ({
  PropertyService: { getPropertyTypes: jest.fn(), createProperty: jest.fn() },
}));
jest.mock('@/api/services/location.service', () => ({
  LocationService: { getLocalities: jest.fn(), getCities: jest.fn() },
}));

const AUSTIN = { id: 1, name: 'Austin', stateName: 'Texas' };

const FILLED = {
  title: 'Garden home',
  description: 'Two floors and a garden.',
  listingType: 'RENT',
  price: '2500',
  depositAmount: '5000',
  maintenanceCharge: '150',
  propertyTypeId: '7',
  addressLine1: '9 Oak St',
  locality: 'Zilker',
  localityId: 5,
  city: 'Austin',
  state: 'Texas',
  country: 'USA',
  postalCode: '78704',
  bedrooms: '3',
  bathrooms: '2',
  balconies: '1',
  carpetArea: '1200',
  builtUpArea: '1400',
  floorNumber: '4',
  totalFloors: '9',
  furnishedStatus: 'SEMI_FURNISHED',
  facingDirection: 'NORTH_EAST',
  parkingCovered: '1',
  parkingOpen: '0',
  ageOfProperty: '6',
  ownershipType: 'FREEHOLD',
  possessionStatus: 'READY_TO_MOVE',
  kitchenType: 'OPEN_KITCHEN',
  waterSupply: 'BOREWELL',
};

describe('listing preview (bug 7)', () => {
  const rows = (form: typeof FILLED) => buildReview(form, 'Condo').flatMap((s) => s.rows);

  it('has a row for every field of the form, so a new field cannot be left out', () => {
    const shown = rows(FILLED).map((r) => r.key);
    expect([...shown].sort()).toEqual(
      Object.keys(FILLED)
        .filter((k) => k !== 'localityId')
        .sort(),
    );
    expect(rows(FILLED).filter((r) => !r.value)).toEqual([]);
  });

  it('writes values the way people read them', () => {
    const value = Object.fromEntries(rows(FILLED).map((r) => [r.key, r.value]));
    expect(value).toMatchObject({
      price: '$2,500',
      propertyTypeId: 'Condo',
      carpetArea: '1,200 sqft',
      furnishedStatus: 'Semi furnished',
      facingDirection: 'North-east',
      ownershipType: 'Fee simple',
      waterSupply: 'Private well',
      parkingOpen: '0',
    });
  });

  it('marks empty optional fields and hides rent terms on a sale', () => {
    const sale = rows({ ...FILLED, listingType: 'SALE', bedrooms: '', kitchenType: '' });
    const keys = sale.map((r) => r.key);
    expect(keys).not.toContain('depositAmount');
    expect(keys).not.toContain('maintenanceCharge');
    expect(sale.find((r) => r.key === 'bedrooms')?.value).toBeNull();
    expect(sale.find((r) => r.key === 'kitchenType')?.value).toBeNull();
  });
});

describe('CreateListingScreen', () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const mount = (selectedCity: typeof AUSTIN | null) => {
    (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({ location: { selectedCity } }),
    );
    return render(
      <QueryClientProvider client={client}>
        <CreateListingScreen navigation={navigation} />
      </QueryClientProvider>,
    );
  };

  const toStep2 = async (screen: ReturnType<typeof mount>, listingType = 'SALE') => {
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 3-bed condo in Zilker'), 'Garden home');
    fireEvent.changeText(screen.getByPlaceholderText(/Describe the property in detail/), 'Nice.');
    if (listingType === 'RENT') {
      fireEvent.press(screen.getByText('RENT'));
      fireEvent.changeText(screen.getByPlaceholderText('e.g. 100000'), '5000');
      fireEvent.press(screen.getByText('SALE'));
    }
    fireEvent.changeText(screen.getByPlaceholderText('e.g. 5000000'), '500000');
    fireEvent.press(await screen.findByText('Condo'));
    fireEvent.press(screen.getByText('Next Step'));
    await screen.findByText('Property Address');
  };

  beforeEach(() => {
    jest.clearAllMocks();
    client.clear();
    jest.spyOn(Alert, 'alert').mockImplementation(jest.fn());
    (PropertyService.getPropertyTypes as jest.Mock).mockResolvedValue({
      data: { data: [{ id: 7, name: 'Condo' }] },
    });
    (LocationService.getCities as jest.Mock).mockResolvedValue({ data: { data: [AUSTIN] } });
    (LocationService.getLocalities as jest.Mock).mockResolvedValue({
      data: { data: [{ id: 5, name: 'Zilker' }] },
    });
  });

  it('asks for the city and state before the neighbourhood (bug 6)', async () => {
    const screen = mount(null);
    await toStep2(screen);
    const text = JSON.stringify(screen.toJSON());
    const at = (label: string) => text.indexOf(`"${label}"`);
    expect(at('City *')).toBeGreaterThan(-1);
    expect(at('City *')).toBeLessThan(at('State *'));
    expect(at('State *')).toBeLessThan(at('Neighbourhood / Area *'));
  });

  it('keeps the neighbourhood closed until a city is chosen, then lists that city', async () => {
    const screen = mount(null);
    await toStep2(screen);
    fireEvent.press(screen.getByText('Select a city first'));
    expect(screen.queryByText('Select Neighbourhood')).toBeNull();
    expect(LocationService.getLocalities).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Select city'));
    fireEvent.press(await screen.findByText('Austin'));
    fireEvent.press(await screen.findByText('Select neighbourhood'));
    expect(await screen.findByText('Zilker')).toBeTruthy();
  });

  it('previews what was entered, edits in place, then refreshes My Listings after saving (bugs 7, 8)', async () => {
    (PropertyService.createProperty as jest.Mock).mockResolvedValue({
      data: { data: { title: 'Garden home' } },
    });
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const screen = mount(AUSTIN);
    await toStep2(screen, 'RENT');
    fireEvent.changeText(screen.getByPlaceholderText('Building name, street, area'), '9 Oak St');
    fireEvent.press(screen.getByText('Select neighbourhood'));
    fireEvent.press(await screen.findByText('Zilker'));
    fireEvent.press(screen.getByText('Next Step'));
    fireEvent.press(await screen.findByText('Next Step'));

    const preview = within(await screen.findByTestId('listing-preview'));
    expect(preview.getByText('Garden home')).toBeTruthy();
    expect(preview.getByText('Nice.')).toBeTruthy();
    expect(preview.getByText('9 Oak St')).toBeTruthy();
    expect(preview.getByText('Zilker')).toBeTruthy();
    expect(preview.getByText('$500,000')).toBeTruthy();
    expect(preview.queryByText('Deposit')).toBeNull();

    // Edit jumps to the step with everything still filled in.
    fireEvent.press(preview.getByLabelText('Edit Location'));
    expect(screen.getByDisplayValue('9 Oak St')).toBeTruthy();
    fireEvent.changeText(screen.getByDisplayValue('9 Oak St'), '10 Oak St');
    fireEvent.press(screen.getByText('Next Step'));
    fireEvent.press(await screen.findByText('Next Step'));
    expect(
      within(await screen.findByTestId('listing-preview')).getByText('10 Oak St'),
    ).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Save as Draft'));
    });
    await waitFor(() => expect(PropertyService.createProperty).toHaveBeenCalled());
    const payload = (PropertyService.createProperty as jest.Mock).mock.calls[0][0];
    // Typed while the form said Rent, then switched to Sale: not part of the listing.
    expect(payload).not.toHaveProperty('depositAmount');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.myListings });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.realtorStats });
  });
});
