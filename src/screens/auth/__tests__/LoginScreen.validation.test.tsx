import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useDispatch, useSelector } from 'react-redux';

import LoginScreen from '../LoginScreen';

jest.mock('react-redux', () => ({
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

const mockUseDispatch = useDispatch as jest.MockedFunction<typeof useDispatch>;
const mockUseSelector = useSelector as jest.MockedFunction<typeof useSelector>;

describe('LoginScreen identifier validation', () => {
  const setup = () => {
    const dispatch = jest.fn();
    mockUseDispatch.mockReturnValue(dispatch);
    mockUseSelector.mockImplementation((selector: any) =>
      selector({ auth: { loading: false, error: null } }),
    );
    const screen = render(<LoginScreen navigation={{ navigate: jest.fn() } as any} />);
    return { dispatch, screen };
  };

  it('rejects a phone number with too few digits before requesting an OTP', async () => {
    const { dispatch, screen } = setup();

    fireEvent.changeText(screen.getByPlaceholderText('Enter local number'), '12');
    fireEvent.press(screen.getByText('Continue with OTP'));

    await waitFor(() => {
      expect(screen.getByText('Enter a valid phone number (7–15 digits)')).toBeTruthy();
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('rejects a malformed email on the email tab before requesting an OTP', async () => {
    const { dispatch, screen } = setup();

    fireEvent.press(screen.getByText('Email'));
    dispatch.mockClear(); // switching tabs clears stale errors
    fireEvent.changeText(screen.getByPlaceholderText('Enter your email address'), 'not-an-email');
    fireEvent.press(screen.getByText('Continue with OTP'));

    await waitFor(() => {
      expect(screen.getByText('Enter a valid email address')).toBeTruthy();
    });
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('LoginScreen mode switch clears stale error (Bug 14)', () => {
  it('dispatches clearError when the mode toggle button is pressed', async () => {
    const dispatch = jest.fn();
    mockUseDispatch.mockReturnValue(dispatch);
    mockUseSelector.mockImplementation((selector: any) =>
      selector({ auth: { loading: false, error: 'Invalid credentials' } }),
    );

    const screen = render(<LoginScreen navigation={{ navigate: jest.fn() } as any} />);

    fireEvent.press(screen.getByText('Login with password instead'));

    const clearErrorCall = dispatch.mock.calls.find(
      ([action]: any[]) => action?.type === 'auth/clearError',
    );
    expect(clearErrorCall).toBeDefined();
  });

  it('dispatches clearError when switching back from password to OTP', async () => {
    const dispatch = jest.fn().mockReturnValue({ type: '' });
    mockUseDispatch.mockReturnValue(dispatch);
    mockUseSelector.mockImplementation((selector: any) =>
      selector({ auth: { loading: false, error: null } }),
    );

    const screen = render(<LoginScreen navigation={{ navigate: jest.fn() } as any} />);

    fireEvent.press(screen.getByText('Login with password instead'));
    dispatch.mockClear();

    fireEvent.press(screen.getByText('Use OTP instead'));
    const clearErrorCall = dispatch.mock.calls.find(
      ([action]: any[]) => action?.type === 'auth/clearError',
    );
    expect(clearErrorCall).toBeDefined();
  });
});
