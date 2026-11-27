import React from 'react';
import { Alert, Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useDispatch, useSelector } from 'react-redux';
import ProfileScreen from '../ProfileScreen';

jest.mock('react-redux', () => ({ useDispatch: jest.fn(), useSelector: jest.fn() }));
// The screen refreshes the profile on focus; outside a navigator, focus is the first render.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

describe('ProfileScreen support email', () => {
  const mockUser = () => {
    (useDispatch as unknown as jest.Mock).mockReturnValue(jest.fn());
    (useSelector as unknown as jest.Mock).mockImplementation((selector: any) =>
      selector({
        auth: {
          user: {
            firstName: 'Demo',
            lastName: 'Buyer',
            email: 'buyer@example.com',
            roles: ['BUYER'],
          },
        },
      }),
    );
  };

  it('opens the support address and shows the address when no mail app is available', async () => {
    mockUser();
    jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no mail app'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(jest.fn());
    const screen = render(<ProfileScreen navigation={{ navigate: jest.fn() }} />);

    fireEvent.press(screen.getByText('Help & Support'));
    const actions = alert.mock.calls[0][2] as any[];
    actions.find((action) => action.text === 'Email Us').onPress();

    expect(Linking.openURL).toHaveBeenCalledWith(
      'mailto:support@propertyapp.com?subject=Help%20%26%20Support',
    );
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Email Us', 'Send an email to:\nsupport@propertyapp.com'),
    );
  });

  // Notifications is registered on the root stack only (AppNavigator); React Navigation hands a
  // navigate it cannot handle up to the parent, so the screen just navigates by name.
  it('opens notifications by route name', () => {
    mockUser();
    const navigation = { navigate: jest.fn() };
    const screen = render(<ProfileScreen navigation={navigation} />);

    fireEvent.press(screen.getByText('Notifications'));
    expect(navigation.navigate).toHaveBeenCalledWith('Notifications');
  });
});
