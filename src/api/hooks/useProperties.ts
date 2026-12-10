import { useSelector } from 'react-redux';
import { PublicService } from '@/api/services/public.service';
import type { RootState } from '@/store';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { PropertyService } from '@/api/services/property.service';
import { queryKeys, STALE_TIME } from '@/api/queryClient';
import type { ContactRevealResponse, PropertyDTO } from '@/api/types/property.types';

export const useSearchInfiniteQuery = (
  filters: Record<string, any>,
  options?: { enabled?: boolean; pageSize?: number },
) => {
  const pageSize = options?.pageSize ?? 20;
  return useInfiniteQuery({
    queryKey: ['property', 'search', filters, pageSize] as const,
    enabled: options?.enabled ?? true,
    staleTime: 0,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await PropertyService.search({
        ...filters,
        page: pageParam as number,
        size: pageSize,
      });
      return res.data.data;
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage || lastPage.last) return undefined;
      return (lastPage.pageNumber ?? 0) + 1;
    },
    select: (data) => ({
      pages: data.pages,
      pageParams: data.pageParams,
      items: data.pages.flatMap((p) => p?.content ?? []) as PropertyDTO[],
      hasMore: data.pages[data.pages.length - 1] ? !data.pages[data.pages.length - 1]!.last : false,
    }),
  });
};

export const usePropertyTypesQuery = () =>
  useQuery({
    queryKey: ['property', 'types'] as const,
    queryFn: async () => {
      const res = await PropertyService.getPropertyTypes();
      return res.data.data ?? [];
    },
    staleTime: STALE_TIME.STATIC,
  });

export const usePropertyQuery = (id: number | null | undefined) =>
  useQuery({
    queryKey: id != null ? queryKeys.property(id) : ['property', 'none'],
    queryFn: async () => {
      const res = await PropertyService.getById(id as number);
      return res.data.data;
    },
    enabled: id != null,
    staleTime: STALE_TIME.MEDIUM,
  });

export const useMyListingsQuery = (page = 0, size = 50) =>
  useQuery({
    queryKey: [...queryKeys.myListings, page, size] as const,
    queryFn: async () => {
      const res = await PropertyService.getMyListings(page, size);
      return res.data.data?.content ?? ([] as PropertyDTO[]);
    },
    staleTime: STALE_TIME.MEDIUM,
  });

export const useMyListingsInfiniteQuery = (pageSize = 20) =>
  useInfiniteQuery({
    queryKey: [...queryKeys.myListings, 'infinite', pageSize] as const,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const res = await PropertyService.getMyListings(pageParam as number, pageSize);
      return res.data.data;
    },
    getNextPageParam: (lastPage) =>
      !lastPage || lastPage.last ? undefined : (lastPage.pageNumber ?? 0) + 1,
    select: (data) => ({
      pages: data.pages,
      pageParams: data.pageParams,
      items: data.pages.flatMap((p) => p?.content ?? []) as PropertyDTO[],
      hasMore: !(data.pages[data.pages.length - 1]?.last ?? true),
    }),
    staleTime: STALE_TIME.MEDIUM,
  });

/** Every listing write makes these stale (ADR-0019): the agent's list, their counts, the listing. */
export const invalidateListings = (qc: QueryClient, propertyId?: number) => {
  void qc.invalidateQueries({ queryKey: queryKeys.myListings });
  void qc.invalidateQueries({ queryKey: queryKeys.realtorStats });
  if (propertyId != null) void qc.invalidateQueries({ queryKey: queryKeys.property(propertyId) });
};

export const useRequestDeletionMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => PropertyService.requestDeletion(id),
    onSettled: (_data, _error, id) => invalidateListings(qc, id),
  });
};

export const usePublishPropertyMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => PropertyService.publishProperty(id),
    onSettled: (_data, _error, id) => invalidateListings(qc, id),
  });
};

export const useCloseListingMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'SOLD' | 'RENTED' | 'INACTIVE' }) =>
      PropertyService.closeListing(id, status),
    onSettled: (_data, _error, { id }) => invalidateListings(qc, id),
  });
};

// Signed out, the agent's phone and email come from the guest route (ADR-0007 Am. 2).
export const useRevealContactMutation = () => {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  return useMutation<ContactRevealResponse, Error, number>({
    mutationFn: async (propertyId: number) => {
      if (!isAuthenticated) {
        const res = await PublicService.guestContact(propertyId);
        const c = res.data.data ?? {};
        return { phone: c.phone, email: c.email, ownerName: c.agentName, alreadyContacted: false };
      }
      const res = await PropertyService.revealContact(propertyId);
      return res.data.data as ContactRevealResponse;
    },
  });
};
