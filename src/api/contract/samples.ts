/**
 * Request and response samples shaped like the real API (ADR-0011). Each is typed against the
 * generated spec types and validated at runtime in __tests__/samples.contract.test.ts. Tests that
 * mock the API should build their payloads from these, so the mocks stay true to the backend.
 */
import type { components } from '@/api/generated/api';

type Schemas = components['schemas'];

const inquiry = {
  id: 1,
  propertyId: 10,
  propertyTitle: 'Sea View Apartment',
  inquirerId: 7,
  realtorId: 4,
  realtorName: 'Demo Agent',
  name: 'John Buyer',
  email: 'john@example.com',
  phone: '+15550000001',
  message: 'I am interested in this property.',
  status: 'NEW',
  createdAt: '2026-06-01T10:00:00',
} satisfies Schemas['InquiryDTO'];

const propertyCard = {
  id: 22,
  title: 'Lake House',
  listingType: 'SALE',
  price: 525000,
  city: 'Austin',
  locality: 'Zilker',
  bedrooms: 3,
  furnishedStatus: 'UNFURNISHED',
  primaryImageUrl: 'https://example.com/lake-house.jpg',
  verified: false,
  premium: false,
  ownerName: 'Demo Agent',
} satisfies Schemas['PropertyCardDTO'];

const page = <T>(content: T[]) => ({
  content,
  pageNumber: 0,
  pageSize: 20,
  totalElements: content.length,
  totalPages: 1,
  first: true,
  last: true,
  empty: content.length === 0,
});

export const samples = {
  loginRequest: {
    identifier: 'buyer@example.com',
    password: 'Str0ng@Passw0rd',
  } satisfies Schemas['LoginWithPasswordRequest'],

  authResponse: {
    success: true,
    message: 'Login successful',
    data: {
      accessToken: 'header.payload.signature',
      refreshToken: 'header.payload.signature',
      tokenType: 'Bearer',
      expiresIn: 86400000,
      id: 7,
      email: 'buyer@example.com',
      firstName: 'Demo',
      lastName: 'Buyer',
      phone: '+15125550111',
      roles: ['BUYER'],
    },
    timestamp: '2026-11-07T10:00:00',
  } satisfies Schemas['ApiResponseAuthResponse'],

  inquiry,
  inquiryPage: page([inquiry]) satisfies Schemas['PageResponseInquiryDTO'],

  propertyCard,
  propertyCardPage: page([propertyCard]) satisfies Schemas['PageResponsePropertyCardDTO'],

  notification: {
    id: 3,
    type: 'INQUIRY_RECEIVED',
    title: 'New inquiry',
    body: 'A buyer contacted you',
    entityType: 'PROPERTY',
    entityId: 10,
    read: false,
    createdAt: '2026-11-07T10:00:00',
  } satisfies Schemas['NotificationDTO'],

  publicContact: {
    agentId: 4,
    agentName: 'Demo Agent',
    phone: '+15125550100',
    email: 'agent@example.com',
  } satisfies Schemas['PublicContactDTO'],
};

/** Which schema each sample must satisfy. */
export const sampleSchemas: Record<keyof typeof samples, string> = {
  loginRequest: 'LoginWithPasswordRequest',
  authResponse: 'ApiResponseAuthResponse',
  inquiry: 'InquiryDTO',
  inquiryPage: 'PageResponseInquiryDTO',
  propertyCard: 'PropertyCardDTO',
  propertyCardPage: 'PageResponsePropertyCardDTO',
  notification: 'NotificationDTO',
  publicContact: 'PublicContactDTO',
};
