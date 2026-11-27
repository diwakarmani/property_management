import axiosClient from '@/api/client/axiosClient';
import type { ApiResponse } from '@/api/types/auth.types';
import type { components } from '@/api/generated/api';

export type GuestInquiryRequest = components['schemas']['GuestInquiryRequest'];
export type PublicContactDTO = components['schemas']['PublicContactDTO'];

/** Phones go to the API as + and digits, as on web (ADR-0008 Am. 2). */
export const normalizePhone = (raw: string): string | undefined => {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const digits = trimmed.replace(/\D/g, '');
  return digits ? `${trimmed.startsWith('+') ? '+' : ''}${digits}` : undefined;
};

/** Routes a signed-out visitor may use to reach an agent (ADR-0007 Am. 1 and 2). */
export const PublicService = {
  guestInquiry: (propertyId: number, body: Omit<GuestInquiryRequest, 'source'>) =>
    axiosClient.post<ApiResponse<{ received?: boolean }>>(
      `/api/public/properties/${propertyId}/inquiries`,
      { ...body, source: 'MOBILE' },
      { skipSuccessToast: true },
    ),

  guestContact: (propertyId: number) =>
    axiosClient.post<ApiResponse<PublicContactDTO>>(
      `/api/public/properties/${propertyId}/contact`,
      {},
      { skipSuccessToast: true },
    ),
};
