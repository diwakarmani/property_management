import { pickRoleKey, requiresLocationSelection } from '../AppNavigator';

describe('pickRoleKey', () => {
  it('routes SUPER_ADMIN to admin', () => {
    expect(pickRoleKey(['SUPER_ADMIN'])).toBe('admin');
  });

  it('routes REALTOR to realtor', () => {
    expect(pickRoleKey(['REALTOR'])).toBe('realtor');
  });

  it('gives a retired SELLER role no app of its own (ADR-0003): buyer tabs', () => {
    expect(pickRoleKey(['SELLER'])).toBe('buyer');
  });

  it('routes BUYER to buyer (default tab navigator)', () => {
    expect(pickRoleKey(['BUYER'])).toBe('buyer');
  });

  it('defaults to buyer when no roles are present', () => {
    expect(pickRoleKey([])).toBe('buyer');
    expect(pickRoleKey(undefined)).toBe('buyer');
    expect(pickRoleKey(null)).toBe('buyer');
  });

  it('picks the highest-privilege role first when multiple are present', () => {
    expect(pickRoleKey(['BUYER', 'SUPER_ADMIN'])).toBe('admin');
    expect(pickRoleKey(['SELLER', 'REALTOR'])).toBe('realtor');
    expect(pickRoleKey(['BUYER', 'SELLER'])).toBe('buyer');
  });

  it('ignores unknown roles and falls back to buyer', () => {
    expect(pickRoleKey(['FAKE_ROLE'])).toBe('buyer');
  });
});

describe('requiresLocationSelection', () => {
  it('only gates buyer sessions without a selected location', () => {
    expect(requiresLocationSelection(['BUYER'], false)).toBe(true);
    expect(requiresLocationSelection(['BUYER'], true)).toBe(false);
  });

  it('does not gate admin or agent sessions', () => {
    expect(requiresLocationSelection(['SUPER_ADMIN'], false)).toBe(false);
    expect(requiresLocationSelection(['REALTOR'], false)).toBe(false);
  });

  it('treats an old BUYER+SELLER account as a buyer (SELLER grants nothing)', () => {
    expect(requiresLocationSelection(['BUYER', 'SELLER'], false)).toBe(true);
  });

  it('does not gate mixed higher-privilege sessions', () => {
    expect(requiresLocationSelection(['BUYER', 'SUPER_ADMIN'], false)).toBe(false);
    expect(requiresLocationSelection(['BUYER', 'REALTOR'], false)).toBe(false);
  });
});
