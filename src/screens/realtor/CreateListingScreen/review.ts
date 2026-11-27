import { AVAILABILITY, KITCHEN, OWNERSHIP, WATER, labelOf } from '@/utils/constants/listingOptions';
import type { FormData } from './index';

/** `value` is null when an optional field was left empty. */
export type ReviewRow = { key: keyof FormData; label: string; value: string | null };
export type ReviewSection = { title: string; step: number; rows: ReviewRow[] };

const text = (v: string) => v.trim() || null;
const money = (v: string) => (v.trim() ? `$${Number(v).toLocaleString('en-US')}` : null);
const sqft = (v: string) => (v.trim() ? `${Number(v).toLocaleString('en-US')} sqft` : null);
/** "SEMI_FURNISHED" -> "Semi furnished". */
const words = (v: string) => labelOf({}, v) ?? null;
const compass = (v: string) => (v ? (words(v.replace(/_/g, '-')) ?? null) : null);

export const hasRentTerms = (listingType: string) => listingType !== 'SALE';

/**
 * Everything the agent entered, grouped like the form steps (ADR-0019). Every form field but the
 * hidden `localityId` appears, so the agent can check the listing before saving it.
 */
export const buildReview = (form: FormData, propertyTypeName?: string): ReviewSection[] => {
  const row = (key: keyof FormData, label: string, value: string | null): ReviewRow => ({
    key,
    label,
    value,
  });
  const rent = hasRentTerms(form.listingType);
  return [
    {
      title: 'Basic information',
      step: 1,
      rows: [
        row('title', 'Title', text(form.title)),
        row('listingType', 'Listing type', words(form.listingType)),
        row('propertyTypeId', 'Property type', propertyTypeName ?? null),
        row('price', rent ? 'Price per month' : 'Price', money(form.price)),
        ...(rent
          ? [
              row('depositAmount', 'Deposit', money(form.depositAmount)),
              row('maintenanceCharge', 'Maintenance per month', money(form.maintenanceCharge)),
            ]
          : []),
        row('description', 'Description', text(form.description)),
      ],
    },
    {
      title: 'Location',
      step: 2,
      rows: [
        row('addressLine1', 'Address', text(form.addressLine1)),
        row('city', 'City', text(form.city)),
        row('state', 'State', text(form.state)),
        row('locality', 'Neighbourhood', text(form.locality)),
        row('country', 'Country', text(form.country)),
        row('postalCode', 'Postal code', text(form.postalCode)),
      ],
    },
    {
      title: 'Specifications',
      step: 3,
      rows: [
        row('bedrooms', 'Bedrooms', text(form.bedrooms)),
        row('bathrooms', 'Bathrooms', text(form.bathrooms)),
        row('balconies', 'Balconies', text(form.balconies)),
        row('carpetArea', 'Carpet area', sqft(form.carpetArea)),
        row('builtUpArea', 'Built-up area', sqft(form.builtUpArea)),
        row('floorNumber', 'Floor number', text(form.floorNumber)),
        row('totalFloors', 'Total floors', text(form.totalFloors)),
        row(
          'ageOfProperty',
          'Age',
          form.ageOfProperty.trim() ? `${form.ageOfProperty.trim()} yrs` : null,
        ),
        row('parkingCovered', 'Covered parking', text(form.parkingCovered)),
        row('parkingOpen', 'Open parking', text(form.parkingOpen)),
        row('furnishedStatus', 'Furnishing', words(form.furnishedStatus)),
        row('facingDirection', 'Facing', compass(form.facingDirection)),
      ],
    },
    {
      title: 'Property profile',
      step: 4,
      rows: [
        row('ownershipType', 'Ownership', labelOf(OWNERSHIP.labels, form.ownershipType) ?? null),
        row(
          'possessionStatus',
          'Availability',
          labelOf(AVAILABILITY.labels, form.possessionStatus) ?? null,
        ),
        row('kitchenType', 'Kitchen', labelOf(KITCHEN.labels, form.kitchenType) ?? null),
        row('waterSupply', 'Water', labelOf(WATER.labels, form.waterSupply) ?? null),
      ],
    },
  ];
};
