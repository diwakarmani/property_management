/**
 * Tester bug 4 (ADR-0018): "whenever we login in an id it always asks for setting up the facelock".
 * Real store, real storage module and the real session gate, over the AsyncStorage mock.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, {
  bootstrapSession,
  declineBiometricPrompt,
  disableBiometric,
  enableBiometric,
  loadBiometricState,
  login,
  logout,
  verifyOtp,
} from '../authSlice';
import { AuthService } from '@/api/services/auth.service';
import { computeSessionGate } from '@/navigation/sessionGate';
import * as biometricService from '@/utils/biometric/biometricService';
import { saveTokens } from '@/utils/helpers/storage';

jest.mock('@/api/services/auth.service', () => ({
  AuthService: { login: jest.fn(), verifyOtp: jest.fn(), getCurrentUser: jest.fn() },
}));
jest.mock('@/utils/biometric/biometricService', () => ({
  isHardwareAvailable: jest.fn().mockResolvedValue(true),
  isEnrolled: jest.fn().mockResolvedValue(true),
  getSupportedTypes: jest.fn().mockResolvedValue(['fingerprint']),
  authenticate: jest.fn().mockResolvedValue({ success: true }),
}));

const person = (id: number) => ({
  id,
  email: `p${id}@x.com`,
  firstName: 'P',
  lastName: String(id),
  roles: ['REALTOR'],
  accessToken: 'a',
  refreshToken: 'r',
});

const newStore = async () => {
  const store = configureStore({ reducer: { auth: authReducer } });
  await store.dispatch(loadBiometricState());
  return store;
};
type Store = Awaited<ReturnType<typeof newStore>>;

const signIn = async (store: Store, id: number) => {
  (AuthService.login as jest.Mock).mockResolvedValue({ data: { data: person(id) } });
  await store.dispatch(login({ identifier: `p${id}@x.com`, password: 'x' } as any));
};

const gate = (store: Store) => {
  const a = store.getState().auth;
  return computeSessionGate({
    isAuthenticated: a.isAuthenticated,
    activeRole: a.activeRole,
    roles: a.user?.roles,
    hasSelectedLocation: true,
    locked: a.locked,
    biometricSupported: a.biometricSupported,
    biometricPromptShown: a.biometricPromptShown,
  });
};

describe('biometric answer per account (ADR-0018)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    (biometricService.authenticate as jest.Mock).mockResolvedValue({ success: true });
  });

  it('asks a new account once, and not again after "Not now", sign-out and sign-in', async () => {
    const store = await newStore();
    await signIn(store, 1);
    expect(gate(store)).toBe('BiometricEnroll');

    await store.dispatch(declineBiometricPrompt());
    await store.dispatch(logout());
    await signIn(store, 1);

    expect(gate(store)).toBeNull();
    expect(store.getState().auth.biometricEnabled).toBe(false);
  });

  it('keeps the lock on through sign-out: no offer, and the next app start is locked', async () => {
    const store = await newStore();
    await signIn(store, 1);
    await store.dispatch(enableBiometric());
    await store.dispatch(logout());
    await signIn(store, 1);

    expect(gate(store)).toBeNull();
    expect(store.getState().auth.biometricEnabled).toBe(true);
    expect(store.getState().auth.locked).toBe(false); // just typed the password

    await saveTokens('a', 'r');
    (AuthService.getCurrentUser as jest.Mock).mockResolvedValue({ data: { data: person(1) } });
    const restarted = await newStore();
    await restarted.dispatch(bootstrapSession());
    expect(restarted.getState().auth.locked).toBe(true);
  });

  it('gives another account on the same phone its own question and its own answer', async () => {
    const store = await newStore();
    await signIn(store, 1);
    await store.dispatch(enableBiometric());
    await store.dispatch(logout());

    await signIn(store, 2);
    expect(store.getState().auth.biometricEnabled).toBe(false);
    expect(gate(store)).toBe('BiometricEnroll');
    await store.dispatch(declineBiometricPrompt());
    await store.dispatch(logout());

    await signIn(store, 1);
    expect(store.getState().auth.biometricEnabled).toBe(true);
    expect(gate(store)).toBeNull();
  });

  it('applies to sign-in with a code too', async () => {
    await AsyncStorage.setItem('biometric_pref:1', 'off');
    (AuthService.verifyOtp as jest.Mock).mockResolvedValue({ data: { data: person(1) } });
    const store = await newStore();
    await store.dispatch(verifyOtp({ identifier: 'p1@x.com', otpCode: '123456' }));
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(gate(store)).toBeNull();
  });

  it('counts a cancelled first scan as an answer, and turning it off in Profile too', async () => {
    (biometricService.authenticate as jest.Mock).mockResolvedValue({
      success: false,
      error: 'user_cancel',
    });
    const store = await newStore();
    await signIn(store, 1);
    await store.dispatch(enableBiometric());
    expect(await AsyncStorage.getItem('biometric_pref:1')).toBe('off');

    (biometricService.authenticate as jest.Mock).mockResolvedValue({ success: true });
    await store.dispatch(enableBiometric());
    await store.dispatch(disableBiometric());
    await store.dispatch(logout());
    await signIn(store, 1);
    expect(gate(store)).toBeNull();
    expect(store.getState().auth.biometricEnabled).toBe(false);
  });

  it.each([
    [{ biometric_enabled: 'true', biometric_prompt_shown: 'true' }, 'on', true],
    [{ biometric_prompt_shown: 'true' }, 'off', false],
  ])('moves the old flags %j to the restored account', async (flags, stored, locked) => {
    await AsyncStorage.multiSet(Object.entries(flags) as [string, string][]);
    await saveTokens('a', 'r');
    (AuthService.getCurrentUser as jest.Mock).mockResolvedValue({ data: { data: person(1) } });
    const store = await newStore();

    await store.dispatch(bootstrapSession());

    expect(await AsyncStorage.getItem('biometric_pref:1')).toBe(stored);
    expect(await AsyncStorage.getItem('biometric_enabled')).toBeNull();
    expect(await AsyncStorage.getItem('biometric_prompt_shown')).toBeNull();
    expect(store.getState().auth.locked).toBe(locked);
  });

  it('does not ask on a guess when the stored answer cannot be read', async () => {
    const read = jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));
    const store = await newStore();
    await signIn(store, 1);
    expect(gate(store)).toBeNull();
    read.mockRestore();
  });
});
