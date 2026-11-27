/**
 * Listing detail choices in US terms (ADR-0014 Am. 3). Stored values are unchanged; only the
 * words differ. `offered` is what new listings can pick; `labels` also names retired values
 * that older listings may still hold.
 */
export type Option = { key: string; label: string };

const options = (offered: Option[], retired: Option[] = []) => ({
  offered,
  labels: Object.fromEntries([...offered, ...retired].map((o) => [o.key, o.label])) as Record<
    string,
    string
  >,
});

export const OWNERSHIP = options(
  [
    { key: 'FREEHOLD', label: 'Fee simple' },
    { key: 'CO_OPERATIVE_SOCIETY', label: 'Co-op' },
    { key: 'LEASEHOLD', label: 'Leasehold' },
  ],
  [{ key: 'POWER_OF_ATTORNEY', label: 'Power of attorney' }],
);

export const AVAILABILITY = options([
  { key: 'READY_TO_MOVE', label: 'Move-in ready' },
  { key: 'WITHIN_15_DAYS', label: 'Within 15 days' },
  { key: 'WITHIN_1_MONTH', label: 'Within 1 month' },
  { key: 'WITHIN_3_MONTHS', label: 'Within 3 months' },
  { key: 'WITHIN_6_MONTHS', label: 'Within 6 months' },
  { key: 'WITHIN_1_YEAR', label: 'Within 1 year' },
  { key: 'UNDER_CONSTRUCTION', label: 'New construction' },
]);

export const KITCHEN = options(
  [
    { key: 'OPEN_KITCHEN', label: 'Open-plan' },
    { key: 'CLOSED_KITCHEN', label: 'Separate' },
    { key: 'NO_KITCHEN', label: 'No kitchen' },
  ],
  [{ key: 'MODULAR_KITCHEN', label: 'Fitted' }],
);

export const WATER = options(
  [
    { key: 'CORPORATION_WATER', label: 'City water' },
    { key: 'BOREWELL', label: 'Private well' },
    { key: 'BOTH', label: 'City and well' },
  ],
  [
    { key: '24_7_SUPPLY', label: '24/7 supply' },
    { key: 'TANKER', label: 'Delivered' },
  ],
);

/** The choices to show when editing: the offered ones, plus a retired value already set. */
export const choicesFor = (
  set: { offered: Option[]; labels: Record<string, string> },
  current?: string | null,
) =>
  current && !set.offered.some((o) => o.key === current) && set.labels[current]
    ? [...set.offered, { key: current, label: set.labels[current] }]
    : set.offered;

/** A stored value in words, or a readable fallback for anything unknown. */
export const labelOf = (labels: Record<string, string>, value?: string | null) =>
  value
    ? (labels[value] ??
      value
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/^\w/, (c) => c.toUpperCase()))
    : undefined;

/** "1 bed", "3 beds" (never "BHK"). */
export const bedsLabel = (n: number) => `${n} ${n === 1 ? 'bed' : 'beds'}`;
