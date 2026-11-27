import authReducer, {
  bootstrapSession,
  logout,
  setPendingAction,
  clearPendingAction,
  sessionExpired,
} from '../authSlice';

jest.mock('@/api/queryClient', () => ({
  queryClient: { clear: jest.fn() },
  queryKeys: {},
  STALE_TIME: {},
}));

const signedIn = () =>
  authReducer(undefined, {
    type: bootstrapSession.fulfilled.type,
    payload: { authenticated: true, user: { id: 1, email: 'b@x.com', roles: ['BUYER'] } },
  } as any);

describe('authSlice guest mode (ADR-0010 Am. 3)', () => {
  it('holds and clears a pending action', () => {
    let state = authReducer(undefined, setPendingAction({ type: 'favorite', propertyId: 7 }));
    expect(state.pendingAction).toEqual({ type: 'favorite', propertyId: 7 });
    state = authReducer(state, clearPendingAction());
    expect(state.pendingAction).toBeNull();
  });

  it('drops to guest when the session expires, forgetting any pending action', () => {
    let state = signedIn();
    state = authReducer(state, setPendingAction({ type: 'applyAsAgent' }));
    state = authReducer(state, sessionExpired());
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.activeRole).toBeNull();
    expect(state.pendingAction).toBeNull();
  });

  it('forgets a pending action on sign-out', () => {
    let state = authReducer(signedIn(), setPendingAction({ type: 'favorite', propertyId: 3 }));
    state = authReducer(state, { type: logout.fulfilled.type } as any);
    expect(state.pendingAction).toBeNull();
  });

  it('shows the Boot spinner again while a failed start is retried', () => {
    let state = authReducer(undefined, { type: bootstrapSession.rejected.type } as any);
    expect(state.bootstrapped).toBe(true);
    expect(state.bootstrapFailed).toBe(true);
    state = authReducer(state, { type: bootstrapSession.pending.type } as any);
    expect(state.bootstrapped).toBe(false);
    expect(state.bootstrapFailed).toBe(false);
  });
});
