import axiosClient from '../client/axiosClient';
import type { ApiResponse } from '../types/auth.types';
import type { components } from '../generated/api';
import type {
  ConnectRealtorRequest,
  ConnectRealtorResponse,
  RealtorProfileDTO,
  RealtorStatsDTO,
} from '../types/property.types';

export type PublicAgentProfileDTO = components['schemas']['PublicAgentProfileDTO'];

/** The public profile in the shape the agent screens already read. */
export const fromPublicAgentProfile = (p: PublicAgentProfileDTO): RealtorProfileDTO => ({
  id: p.id as number,
  name: p.name ?? '',
  profilePhotoUrl: p.photoUrl,
  bio: p.bio,
  areasServed: p.serviceAreas
    ? p.serviceAreas
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
    : undefined,
  ratingAverage: p.ratingAverage ?? null,
  ratingCount: p.ratingCount,
  activeListingsCount: p.activeListingCount,
  createdAt: p.memberSince,
});

export const RealtorService = {
  getStats: () => axiosClient.get<ApiResponse<RealtorStatsDTO>>('/api/realtor/stats'),

  getProfile: (realtorId: number) =>
    axiosClient.get<ApiResponse<RealtorProfileDTO>>(`/api/realtors/${realtorId}`, {
      skipErrorToast: true,
    }),

  // Public profile (ADR-0006): what guests may see. No email, phone or interaction counts.
  getPublicProfile: (realtorId: number) =>
    axiosClient.get<ApiResponse<PublicAgentProfileDTO>>(`/api/public/agents/${realtorId}`, {
      skipErrorToast: true,
    }),

  connect: (realtorId: number, data: ConnectRealtorRequest) =>
    axiosClient.post<ApiResponse<ConnectRealtorResponse>>(
      `/api/realtors/${realtorId}/connect`,
      data,
    ),
};
