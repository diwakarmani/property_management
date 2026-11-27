import { cardImageOf } from '../cardImage';

const img = (id: number, isPrimary: boolean, thumbnailUrl?: string) => ({
  id,
  imageUrl: `https://cdn.example/images/${id}.jpg`,
  thumbnailUrl,
  isPrimary,
});

describe('cardImageOf (S20: list cards load the card-size copy)', () => {
  it("uses the cover's card copy", () => {
    expect(
      cardImageOf({
        images: [
          img(1, false, 'https://cdn.example/1_card.jpg'),
          img(2, true, 'https://cdn.example/2_card.jpg'),
        ],
      }),
    ).toBe('https://cdn.example/2_card.jpg');
  });

  it('falls back to the cover, then the first photo, then primaryImageUrl', () => {
    expect(cardImageOf({ images: [img(3, true)] })).toBe('https://cdn.example/images/3.jpg');
    expect(cardImageOf({ images: [img(4, false, '')] })).toBe('https://cdn.example/images/4.jpg');
    expect(cardImageOf({ images: [], primaryImageUrl: 'https://cdn.example/p.jpg' })).toBe(
      'https://cdn.example/p.jpg',
    );
    expect(cardImageOf({})).toBeUndefined();
  });
});
