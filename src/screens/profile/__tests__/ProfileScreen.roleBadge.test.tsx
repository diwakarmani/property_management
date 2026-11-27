import React from 'react';
import { render } from '@testing-library/react-native';
import { useDispatch, useSelector } from 'react-redux';
import ProfileScreen from '../ProfileScreen';

jest.mock('react-redux', () => ({ useDispatch: jest.fn(), useSelector: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

// S18 on the phone: an approved agent (roles BUYER, REALTOR) in the agent view saw "BUYER",
// and S17 saw an admin using the buyer view labelled "SUPER ADMIN". The badge names the view
// in use, with the UI word for each role ("Agent" for REALTOR, ADR-0003).
const renderAs = (roles: string[], activeRole: string | null) => {
  (useDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
  (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
    selector({
      auth: {
        user: { firstName: 'Sam', lastName: 'Journey', email: 's@example.com', roles },
        activeRole,
      },
    }),
  );
  return render(<ProfileScreen navigation={{ navigate: jest.fn() }} />);
};

describe('ProfileScreen role badge', () => {
  it('shows Agent for a new agent in the agent view, whatever the role order', () => {
    const screen = renderAs(['BUYER', 'REALTOR'], 'realtor');
    expect(screen.getByTestId('profile-role-badge')).toHaveTextContent('Agent');
    expect(screen.queryByText('BUYER')).toBeNull();
  });

  it('shows Buyer for an admin using the buyer view', () => {
    const screen = renderAs(['SUPER_ADMIN', 'BUYER'], 'buyer');
    expect(screen.getByTestId('profile-role-badge')).toHaveTextContent('Buyer');
  });

  it('falls back to the highest role when no view is chosen yet', () => {
    const screen = renderAs(['BUYER', 'SUPER_ADMIN'], null);
    expect(screen.getByTestId('profile-role-badge')).toHaveTextContent('Super Admin');
  });
});
