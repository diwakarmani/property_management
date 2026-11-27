import { runPendingAction } from '../pendingAction';
import { FavoriteService } from '@/api/services/favorite.service';
import { queryClient, queryKeys } from '@/api/queryClient';
import { toast } from '@/utils/toast';

jest.mock('@/api/services/favorite.service', () => ({
  FavoriteService: { addFavorite: jest.fn() },
}));

describe('runPendingAction (resume after sign-in)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryClient.clear();
  });

  it('saves the listing a guest hearted, marks it saved and refreshes the lists', async () => {
    (FavoriteService.addFavorite as jest.Mock).mockResolvedValue({ data: { success: true } });
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await runPendingAction(
      { type: 'favorite', propertyId: 30 },
      { roles: ['BUYER'], navigate: jest.fn() },
    );

    expect(FavoriteService.addFavorite).toHaveBeenCalledWith(30);
    expect(queryClient.getQueryData(queryKeys.favoritesCheck(30))).toBe(true);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.favorites });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.favoriteIds });
    expect(toast.success).toHaveBeenCalledWith('Saved to your favorites.');
  });

  it('does not save for an account without the buyer role, and says why', async () => {
    await runPendingAction(
      { type: 'favorite', propertyId: 30 },
      { roles: ['REALTOR'], navigate: jest.fn() },
    );
    expect(FavoriteService.addFavorite).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledWith('Saving homes is for home-buyer accounts.');
  });

  it('stays quiet when the save fails (the API client already explained) and claims nothing', async () => {
    (FavoriteService.addFavorite as jest.Mock).mockRejectedValue(new Error('404'));
    await runPendingAction(
      { type: 'favorite', propertyId: 35 },
      { roles: ['BUYER'], navigate: jest.fn() },
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(queryKeys.favoritesCheck(35))).toBeUndefined();
  });

  it('opens the screen the guest was heading to', async () => {
    const navigate = jest.fn(() => true);
    await runPendingAction(
      { type: 'navigate', route: 'ContactAgent', params: { propertyId: 30 } },
      { roles: ['BUYER'], navigate },
    );
    expect(navigate).toHaveBeenCalledWith('ContactAgent', { propertyId: 30 });
  });

  it('takes someone who signed up on the agent path to the application', async () => {
    const navigate = jest.fn(() => true);
    await runPendingAction({ type: 'applyAsAgent' }, { roles: ['BUYER'], navigate });
    expect(navigate).toHaveBeenCalledWith('AgentApplication');
  });
});
