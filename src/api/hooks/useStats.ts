import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { RealtorService, fromPublicAgentProfile } from '@/api/services/realtor.service';
import type { RootState } from '@/store';
import { queryKeys, STALE_TIME } from '@/api/queryClient';
import type {
  ConnectRealtorRequest,
  RealtorProfileDTO,
  RealtorStatsDTO,
} from '@/api/types/property.types';

export const useRealtorStatsQuery = () =>
  useQuery({
    queryKey: queryKeys.realtorStats,
    queryFn: async () => {
      const res = await RealtorService.getStats();
      return res.data.data as RealtorStatsDTO;
    },
    staleTime: STALE_TIME.MEDIUM,
  });

// Guests read the public profile: the signed-in route needs a token (ADR-0006, S7).
export const useRealtorProfileQuery = (realtorId: number | null | undefined) => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  return useQuery({
    queryKey:
      realtorId != null
        ? [...queryKeys.realtorProfile(realtorId), isAuthenticated ? 'account' : 'public']
        : ['realtor', 'profile', 'none'],
    queryFn: async (): Promise<RealtorProfileDTO | undefined> => {
      if (!isAuthenticated) {
        const res = await RealtorService.getPublicProfile(realtorId as number);
        return res.data.data ? fromPublicAgentProfile(res.data.data) : undefined;
      }
      const res = await RealtorService.getProfile(realtorId as number);
      return res.data.data;
    },
    enabled: realtorId != null,
    staleTime: 0,
    retry: false,
    gcTime: 60_000,
  });
};

export const useConnectRealtorMutation = (realtorId: number | null | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ConnectRealtorRequest) => RealtorService.connect(realtorId as number, data),
    onSuccess: () => {
      if (realtorId != null) {
        qc.invalidateQueries({ queryKey: queryKeys.realtorProfile(realtorId) });
      }
    },
  });
};
