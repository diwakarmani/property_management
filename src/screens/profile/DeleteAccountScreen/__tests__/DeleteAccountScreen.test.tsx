/** S8: delete my account on mobile (store requirement; ADR-0008 Am. 1 and 3). */
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import authReducer, { bootstrapSession } from '@/store/slices/authSlice';
import DeleteAccountScreen from '../index';
import { UserService } from '@/api/services/user.service';
import { AuthService } from '@/api/services/auth.service';
import { toast } from '@/utils/toast';

jest.mock('@/api/services/user.service', () => ({ UserService: { deleteMe: jest.fn() } }));
jest.mock('@/api/services/auth.service', () => ({ AuthService: { sendOtp: jest.fn() } }));
jest.mock('@/api/queryClient', () => ({ queryClient: { clear: jest.fn() }, queryKeys: {} }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const confirmAlert = () => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2];
  return buttons.find((b: { text: string }) => b.text === 'Delete my account').onPress();
};

const renderAs = (roles: string[]) => {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch({
    type: bootstrapSession.fulfilled.type,
    payload: { authenticated: true, user: { id: 7, email: 'b@x.com', roles } },
  });
  const navigation = { goBack: jest.fn(), popToTop: jest.fn() };
  const screen = render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Provider store={store}>
        <DeleteAccountScreen navigation={navigation} />
      </Provider>
    </SafeAreaProvider>,
  );
  return { screen, store, navigation };
};

const fillPassword = (screen: ReturnType<typeof render>, password: string) => {
  fireEvent.changeText(screen.getByPlaceholderText('Your password'), password);
  fireEvent.changeText(screen.getByPlaceholderText('DELETE'), 'DELETE');
  fireEvent.press(screen.getAllByText('Delete my account').at(-1)!);
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('DeleteAccountScreen', () => {
  it('needs DELETE typed and the password before asking to confirm', () => {
    const { screen } = renderAs(['BUYER']);
    fireEvent.press(screen.getByText('Delete my account'));
    expect(screen.getByText('Type DELETE in capitals to confirm.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('password path: confirms, deletes, returns to the top of Profile and signs out to guest', async () => {
    (UserService.deleteMe as jest.Mock).mockResolvedValue({ data: {} });
    const { screen, store, navigation } = renderAs(['BUYER']);
    fillPassword(screen, 'S3cret!pw');
    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete your account for good?',
      expect.any(String),
      expect.any(Array),
    );
    await act(async () => {
      await confirmAlert();
    });
    expect(UserService.deleteMe).toHaveBeenCalledWith({ password: 'S3cret!pw' });
    expect(navigation.popToTop).toHaveBeenCalled();
    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(false));
    expect(toast.success).toHaveBeenCalledWith('Your account was deleted.');
  });

  it('code path: sends a code to the account email and deletes with it', async () => {
    (AuthService.sendOtp as jest.Mock).mockResolvedValue({ data: {} });
    (UserService.deleteMe as jest.Mock).mockResolvedValue({ data: {} });
    const { screen } = renderAs(['BUYER']);
    fireEvent.press(screen.getByText('Confirm with a code sent to b@x.com instead'));
    await act(async () => {
      fireEvent.press(screen.getByText('Send me a code'));
    });
    expect(AuthService.sendOtp).toHaveBeenCalledWith({ identifier: 'b@x.com' });
    expect(screen.getByText(/A 6-digit code is on its way to b@x.com/)).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText('123456'), '123456');
    fireEvent.changeText(screen.getByPlaceholderText('DELETE'), 'DELETE');
    fireEvent.press(screen.getByText('Delete my account'));
    await act(async () => {
      await confirmAlert();
    });
    expect(UserService.deleteMe).toHaveBeenCalledWith({
      otpIdentifier: 'b@x.com',
      otpCode: '123456',
    });
  });

  it('a wrong password stays on the form with the message; nobody is signed out', async () => {
    (UserService.deleteMe as jest.Mock).mockRejectedValue({ response: { status: 400 } });
    const { screen, store } = renderAs(['BUYER']);
    fillPassword(screen, 'wrong');
    await act(async () => {
      await confirmAlert();
    });
    expect(screen.getByText('That password is not right.')).toBeTruthy();
    expect(store.getState().auth.isAuthenticated).toBe(true);
  });

  it('an agent with live listings sees the server reason (409)', async () => {
    (UserService.deleteMe as jest.Mock).mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'You have 3 active listings. Reassign or deactivate them first.' },
      },
    });
    const { screen } = renderAs(['BUYER', 'REALTOR']);
    fillPassword(screen, 'pw');
    await act(async () => {
      await confirmAlert();
    });
    expect(
      screen.getByText('You have 3 active listings. Reassign or deactivate them first.'),
    ).toBeTruthy();
  });

  it('admins are told another admin must close the account; no form', () => {
    const { screen } = renderAs(['SUPER_ADMIN']);
    expect(screen.getByTestId('admin-cannot-delete')).toBeTruthy();
    expect(screen.queryByText('Delete my account')).toBeNull();
  });
});
