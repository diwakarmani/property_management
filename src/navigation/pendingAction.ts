import { FavoriteService } from '@/api/services/favorite.service';
import { queryClient, queryKeys } from '@/api/queryClient';
import { hasBuyerRole } from '@/utils/rbac/permissions';
import { toast } from '@/utils/toast';
import type { PendingAction } from '@/store/slices/authSlice';

export interface PendingActionContext {
  roles: string[] | undefined | null;
  navigate: (route: string, params?: object) => boolean;
}

// Runs what a guest asked for once they have signed in (ADR-0008, ADR-0010 Amendment 3).
export const runPendingAction = async (
  action: PendingAction,
  ctx: PendingActionContext,
): Promise<void> => {
  switch (action.type) {
    case 'favorite': {
      if (!hasBuyerRole(ctx.roles)) {
        toast.info('Saving homes is for home-buyer accounts.');
        return;
      }
      try {
        await FavoriteService.addFavorite(action.propertyId);
        queryClient.setQueryData(queryKeys.favoritesCheck(action.propertyId), true);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.favorites }),
          queryClient.invalidateQueries({ queryKey: queryKeys.favoriteIds }),
        ]);
        toast.success('Saved to your favorites.');
      } catch {
        // The API client has already shown why (for example, the listing was taken down).
      }
      return;
    }
    case 'navigate':
      ctx.navigate(action.route, action.params);
      return;
    case 'applyAsAgent':
      // The agent sign-up path continues to the application (ADR-0004, ADR-0008).
      ctx.navigate('AgentApplication');
      return;
  }
};
