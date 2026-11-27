import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryClient';
import {
  AgentApplicationService,
  type AgentApplicationDTO,
  type AgentApplicationRequest,
} from '@/api/services/agentApplication.service';

export const useMyApplicationsQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.myAgentApplications,
    queryFn: async (): Promise<AgentApplicationDTO[]> => {
      const res = await AgentApplicationService.mine();
      return res.data.data ?? [];
    },
    enabled,
    staleTime: 0,
    retry: false,
  });

export const useApplyAsAgentMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AgentApplicationRequest) => AgentApplicationService.apply(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.myAgentApplications }),
  });
};
