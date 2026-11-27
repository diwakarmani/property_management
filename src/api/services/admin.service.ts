import type { components } from '@/api/generated/api';
import axiosClient from '../client/axiosClient';
import type { ApiResponse } from '../types/auth.types';
import type {
  PageResponse,
  PropertyTypeDTO,
  PropertySubTypeDTO,
  PropertyAmenityDTO,
  PropertyDTO,
} from '../types/property.types';

export interface AdminCountryDTO {
  id: number;
  name: string;
  isoCode?: string;
}
export interface AdminStateDTO {
  id: number;
  name: string;
  countryId?: number;
}
export interface AdminCityDTO {
  id: number;
  name: string;
  stateId?: number;
  isActive?: boolean;
}

export interface AdminUserDTO {
  id: number;
  email: string;
  phone?: string;
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  emailVerified: boolean;
  roles: string[];
  locked: boolean;
  isActive: boolean;
  createdAt?: string;
}

export type AgentApplicationDTO = components['schemas']['AgentApplicationDTO'];
export type AgentSummaryDTO = components['schemas']['AgentSummaryDTO'];

export const AdminService = {
  // Agent applications and agents (ADR-0004).
  listAgentApplications: (
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | undefined,
    page = 0,
    size = 50,
  ) =>
    axiosClient.get<ApiResponse<PageResponse<AgentApplicationDTO>>>(
      '/api/admin/agent-applications',
      {
        params: { status, page, size },
      },
    ),
  approveAgentApplication: (id: number) =>
    axiosClient.post<ApiResponse<AgentApplicationDTO>>(
      `/api/admin/agent-applications/${id}/approve`,
      {},
    ),
  rejectAgentApplication: (id: number, reason: string) =>
    axiosClient.post<ApiResponse<AgentApplicationDTO>>(
      `/api/admin/agent-applications/${id}/reject`,
      {
        reason,
      },
    ),
  listAgents: (status: 'ACTIVE' | 'SUSPENDED' | undefined, page = 0, size = 100) =>
    axiosClient.get<ApiResponse<PageResponse<AgentSummaryDTO>>>('/api/admin/agents', {
      params: { status, page, size },
    }),
  suspendAgent: (id: number, reason: string) =>
    axiosClient.post<ApiResponse<AgentSummaryDTO>>(`/api/admin/agents/${id}/suspend`, { reason }),
  reinstateAgent: (id: number) =>
    axiosClient.post<ApiResponse<AgentSummaryDTO>>(`/api/admin/agents/${id}/reinstate`, {}),
  // Move a listing, with its enquiries, to another active agent.
  reassignListing: (propertyId: number, agentId: number) =>
    axiosClient.post<ApiResponse<PropertyDTO>>(`/api/admin/properties/${propertyId}/reassign`, {
      agentId,
    }),

  getUsers: (page = 0, size = 20, role?: string | null) =>
    axiosClient.get<ApiResponse<PageResponse<AdminUserDTO>>>('/api/users', {
      params: { page, size, sortBy: 'id', sortDirection: 'DESC', ...(role ? { role } : {}) },
    }),

  searchUsers: (query: string, page = 0, size = 20) =>
    axiosClient.get<ApiResponse<PageResponse<AdminUserDTO>>>('/api/users/search', {
      params: { query, page, size },
    }),

  deleteUser: (id: number) => axiosClient.delete<ApiResponse<void>>(`/api/users/${id}`),

  assignRoles: (id: number, roles: string[]) =>
    axiosClient.post<ApiResponse<void>>(`/api/users/${id}/roles`, roles),

  activateUser: (id: number) =>
    axiosClient.post<ApiResponse<AdminUserDTO>>(`/api/users/${id}/activate`),

  deactivateUser: (id: number) =>
    axiosClient.post<ApiResponse<AdminUserDTO>>(`/api/users/${id}/deactivate`),

  refreshDiscoveryCache: () => axiosClient.post<ApiResponse<void>>('/api/admin/discovery/refresh'),

  getPropertyTypesAdmin: () =>
    axiosClient.get<ApiResponse<PropertyTypeDTO[]>>('/api/admin/property-config/types'),

  getAmenitiesAdmin: () =>
    axiosClient.get<ApiResponse<PropertyAmenityDTO[]>>('/api/admin/property-config/amenities'),

  createPropertyType: (dto: { name: string; description?: string; isActive?: boolean }) =>
    axiosClient.post<ApiResponse<PropertyTypeDTO>>('/api/admin/property-config/types', dto, {
      skipErrorToast: true,
    } as any),

  updatePropertyType: (
    id: number,
    dto: { name: string; description?: string; isActive?: boolean },
  ) =>
    axiosClient.put<ApiResponse<PropertyTypeDTO>>(`/api/admin/property-config/types/${id}`, dto, {
      skipErrorToast: true,
    } as any),

  deletePropertyType: (id: number) =>
    axiosClient.delete<ApiResponse<void>>(`/api/admin/property-config/types/${id}`, {
      skipErrorToast: true,
    } as any),

  createSubType: (dto: {
    name: string;
    description?: string;
    propertyTypeId: number;
    isActive?: boolean;
  }) =>
    axiosClient.post<ApiResponse<PropertySubTypeDTO>>('/api/admin/property-config/sub-types', dto, {
      skipErrorToast: true,
    } as any),

  createAmenity: (dto: {
    name: string;
    category?: string;
    iconClass?: string;
    isActive?: boolean;
  }) =>
    axiosClient.post<ApiResponse<PropertyAmenityDTO>>('/api/admin/property-config/amenities', dto, {
      skipErrorToast: true,
    } as any),

  updateAmenity: (
    id: number,
    dto: { name: string; category?: string; iconClass?: string; isActive?: boolean },
  ) =>
    axiosClient.put<ApiResponse<PropertyAmenityDTO>>(
      `/api/admin/property-config/amenities/${id}`,
      dto,
      { skipErrorToast: true } as any,
    ),

  deleteAmenity: (id: number) =>
    axiosClient.delete<ApiResponse<void>>(`/api/admin/property-config/amenities/${id}`, {
      skipErrorToast: true,
    } as any),

  getAdminCountries: () => axiosClient.get<AdminCountryDTO[]>('/api/admin/locations/countries'),

  getAdminStates: (countryId: number) =>
    axiosClient.get<AdminStateDTO[]>(`/api/admin/locations/countries/${countryId}/states`),

  getAdminCities: (stateId: number) =>
    axiosClient.get<AdminCityDTO[]>(`/api/admin/locations/states/${stateId}/cities`),

  importCountry: (name: string) =>
    axiosClient.post<void>('/api/admin/locations/bootstrap/country', null, { params: { name } }),

  importStates: (countryId: number) =>
    axiosClient.post<void>(`/api/admin/locations/bootstrap/${countryId}/states`),

  importCities: (stateId: number) =>
    axiosClient.post<void>(`/api/admin/locations/bootstrap/${stateId}/cities`),

  activateCity: (cityId: number) =>
    axiosClient.post<void>(`/api/admin/locations/cities/${cityId}/activate`),

  getAdminProperties: (status?: string, page = 0, size = 20) =>
    axiosClient.get<ApiResponse<PageResponse<PropertyDTO>>>('/api/admin/properties', {
      params: { status, page, size, sortBy: 'createdAt', sortDirection: 'DESC' },
    }),

  approveProperty: (id: number) =>
    axiosClient.post<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/approve`),

  rejectProperty: (id: number, reason?: string) =>
    axiosClient.post<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/reject`, { reason }),

  toggleFeatured: (id: number) =>
    axiosClient.patch<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/toggle-featured`),

  toggleVerified: (id: number) =>
    axiosClient.patch<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/toggle-verified`),

  approveDeletion: (id: number) =>
    axiosClient.post<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/approve-deletion`),

  rejectDeletion: (id: number, reason?: string) =>
    axiosClient.post<ApiResponse<PropertyDTO>>(`/api/admin/properties/${id}/reject-deletion`, {
      reason,
    }),
};
