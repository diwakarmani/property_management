import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
};

export const saveTokens = async (accessToken: string, refreshToken: string) => {
  await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, accessToken);
  await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, refreshToken);
};

export const getAccessToken = async () => {
  return await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
};

export const getRefreshToken = async () => {
  return await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
  await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
};

const ACTIVE_ROLE_KEY = 'active_role';

export const saveActiveRole = async (role: string): Promise<void> => {
  await AsyncStorage.setItem(ACTIVE_ROLE_KEY, role);
};

export const getActiveRole = async (): Promise<string | null> => {
  return AsyncStorage.getItem(ACTIVE_ROLE_KEY);
};

export const clearActiveRole = async (): Promise<void> => {
  await AsyncStorage.removeItem(ACTIVE_ROLE_KEY);
};

export const set = async (key: string, value: any) => {
  await AsyncStorage.setItem(key, JSON.stringify(value));
};

export const get = async (key: string) => {
  const value = await AsyncStorage.getItem(key);
  return value ? JSON.parse(value) : null;
};

export const remove = async (key: string) => {
  await AsyncStorage.removeItem(key);
};

export const clear = async () => {
  await AsyncStorage.clear();
};

// The answer to "lock the app with biometrics?" is kept per account on this device and outlives
// sign-out (ADR-0018), so nobody is asked twice. A plain flag, so AsyncStorage (not SecureStore) is
// correct; the session secrets stay in the token keys above.
export type BiometricPreference = 'on' | 'off';

const biometricKey = (userId: number) => `biometric_pref:${userId}`;
// Up to S21 one pair of flags covered whoever was signed in, and sign-out deleted them.
const LEGACY_ENABLED_KEY = 'biometric_enabled';
const LEGACY_PROMPT_SHOWN_KEY = 'biometric_prompt_shown';

/** Null means this account was never asked. */
export const getBiometricPreference = async (
  userId: number,
): Promise<BiometricPreference | null> => {
  const value = await AsyncStorage.getItem(biometricKey(userId));
  return value === 'on' || value === 'off' ? value : null;
};

export const setBiometricPreference = async (
  userId: number,
  value: BiometricPreference,
): Promise<void> => {
  await AsyncStorage.setItem(biometricKey(userId), value);
};

export const removeBiometricPreference = async (userId: number): Promise<void> => {
  await AsyncStorage.removeItem(biometricKey(userId));
};

/** Hands the old flags to the account whose stored session is being restored, then removes them. */
export const migrateLegacyBiometricPreference = async (userId: number): Promise<void> => {
  const [enabled, shown] = await Promise.all([
    AsyncStorage.getItem(LEGACY_ENABLED_KEY),
    AsyncStorage.getItem(LEGACY_PROMPT_SHOWN_KEY),
  ]);
  if (enabled === null && shown === null) return;
  if ((await getBiometricPreference(userId)) === null) {
    if (enabled === 'true') await setBiometricPreference(userId, 'on');
    else if (shown === 'true') await setBiometricPreference(userId, 'off');
  }
  await AsyncStorage.multiRemove([LEGACY_ENABLED_KEY, LEGACY_PROMPT_SHOWN_KEY]);
};
