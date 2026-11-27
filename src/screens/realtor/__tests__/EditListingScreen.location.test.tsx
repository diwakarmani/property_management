/** Tester bug 6 on the edit screen too (ADR-0019). */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EditListingScreen from '../EditListingScreen';
import { PropertyService } from '@/api/services/property.service';

jest.mock('@/api/services/property.service', () => ({
  PropertyService: { getPropertyTypes: jest.fn(), getById: jest.fn(), updateProperty: jest.fn() },
}));

it('asks for the city and state before the neighbourhood', async () => {
  (PropertyService.getPropertyTypes as jest.Mock).mockResolvedValue({
    data: { data: [{ id: 7, name: 'Condo' }] },
  });
  (PropertyService.getById as jest.Mock).mockResolvedValue({
    data: {
      data: {
        id: 1,
        title: 'T',
        description: 'D',
        price: 1,
        propertyTypeName: 'Condo',
        addressLine1: '1 St',
        city: 'Austin',
        state: 'Texas',
        locality: 'Zilker',
      },
    },
  });
  const screen = render(
    <QueryClientProvider client={new QueryClient()}>
      <EditListingScreen navigation={{ goBack: jest.fn() }} route={{ params: { propertyId: 1 } }} />
    </QueryClientProvider>,
  );
  fireEvent.press(await screen.findByText(/Next/));

  expect(await screen.findByDisplayValue('Zilker')).toBeTruthy();
  const text = JSON.stringify(screen.toJSON());
  const at = (label: string) => text.indexOf(`"${label}"`);
  expect(at('City *')).toBeGreaterThan(-1);
  expect(at('City *')).toBeLessThan(at('State *'));
  expect(at('State *')).toBeLessThan(at('Neighbourhood / Area'));
});
