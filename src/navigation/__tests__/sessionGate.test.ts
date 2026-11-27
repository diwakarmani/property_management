import { computeSessionGate, type SessionGateInput } from '../sessionGate';

const base: SessionGateInput = {
  isAuthenticated: false,
  activeRole: null,
  roles: [],
  hasSelectedLocation: true,
  locked: false,
  biometricSupported: false,
  biometricPromptShown: false,
};

describe('computeSessionGate (ADR-0010 Am. 3)', () => {
  it('lets a guest with a city straight into the app', () => {
    expect(computeSessionGate(base)).toBeNull();
  });

  it('asks a guest without a city to pick one first', () => {
    expect(computeSessionGate({ ...base, hasSelectedLocation: false })).toBe('LocationSetup');
  });

  it('never offers a guest biometrics', () => {
    expect(computeSessionGate({ ...base, biometricSupported: true })).toBeNull();
  });

  it('asks a multi-role account to choose a role before anything else', () => {
    expect(
      computeSessionGate({
        ...base,
        isAuthenticated: true,
        roles: ['BUYER', 'REALTOR'],
        hasSelectedLocation: false,
        biometricSupported: true,
      }),
    ).toBe('RoleSelection');
  });

  it('asks a buyer without a city, but not an agent or admin', () => {
    const signedIn = { ...base, isAuthenticated: true, hasSelectedLocation: false };
    expect(computeSessionGate({ ...signedIn, roles: ['BUYER'], activeRole: 'buyer' })).toBe(
      'LocationSetup',
    );
    expect(
      computeSessionGate({ ...signedIn, roles: ['REALTOR'], activeRole: 'realtor' }),
    ).toBeNull();
    expect(
      computeSessionGate({ ...signedIn, roles: ['SUPER_ADMIN'], activeRole: 'admin' }),
    ).toBeNull();
  });

  it('offers biometrics once, after role and city, only on supported devices', () => {
    const buyer = {
      ...base,
      isAuthenticated: true,
      roles: ['BUYER'],
      activeRole: 'buyer' as const,
    };
    expect(computeSessionGate({ ...buyer, biometricSupported: true })).toBe('BiometricEnroll');
    expect(
      computeSessionGate({ ...buyer, biometricSupported: true, biometricPromptShown: true }),
    ).toBeNull();
    expect(computeSessionGate({ ...buyer, biometricSupported: null })).toBeNull();
    expect(computeSessionGate({ ...buyer, biometricSupported: true, locked: true })).toBeNull();
  });
});
