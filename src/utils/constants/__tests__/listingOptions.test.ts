import {
  AVAILABILITY,
  KITCHEN,
  OWNERSHIP,
  WATER,
  bedsLabel,
  choicesFor,
  labelOf,
} from '../listingOptions';

describe('listing options in US terms (ADR-0014 Am. 3)', () => {
  it('offers only US choices for new listings', () => {
    expect(OWNERSHIP.offered.map((o) => o.label)).toEqual(['Fee simple', 'Co-op', 'Leasehold']);
    expect(KITCHEN.offered.map((o) => o.key)).not.toContain('MODULAR_KITCHEN');
    expect(WATER.offered.map((o) => o.label)).toEqual([
      'City water',
      'Private well',
      'City and well',
    ]);
    expect(AVAILABILITY.labels.READY_TO_MOVE).toBe('Move-in ready');
    const words = JSON.stringify([OWNERSHIP, KITCHEN, WATER, AVAILABILITY]);
    expect(words).not.toMatch(/Freehold|Borewell|Corporation|Modular|Tanker|Ready to Move/);
  });

  it('still names retired values on old listings, and keeps them selectable when editing one', () => {
    expect(labelOf(OWNERSHIP.labels, 'POWER_OF_ATTORNEY')).toBe('Power of attorney');
    expect(labelOf(KITCHEN.labels, 'MODULAR_KITCHEN')).toBe('Fitted');
    expect(choicesFor(OWNERSHIP, 'POWER_OF_ATTORNEY').map((o) => o.key)).toEqual([
      'FREEHOLD',
      'CO_OPERATIVE_SOCIETY',
      'LEASEHOLD',
      'POWER_OF_ATTORNEY',
    ]);
    expect(choicesFor(OWNERSHIP, 'FREEHOLD')).toBe(OWNERSHIP.offered);
    expect(choicesFor(OWNERSHIP, null)).toBe(OWNERSHIP.offered);
  });

  it('reads an unknown value instead of showing a code, and nothing for none', () => {
    expect(labelOf(WATER.labels, 'RAIN_BARREL')).toBe('Rain barrel');
    expect(labelOf(WATER.labels, undefined)).toBeUndefined();
  });

  it('counts bedrooms in beds', () => {
    expect(bedsLabel(1)).toBe('1 bed');
    expect(bedsLabel(3)).toBe('3 beds');
  });
});
