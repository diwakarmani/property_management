import type { PropertyDTO } from '@/api/types/property.types';

/**
 * The photo for a listing in a list: the cover's card-size copy (800 px, ADR-0016) when the backend
 * made one, else the cover itself. Full photos are up to 2048 px; a card needs far less (S20).
 */
export function cardImageOf(
  p: Pick<PropertyDTO, 'images' | 'primaryImageUrl'>,
): string | undefined {
  const cover = p.images?.find((i) => i.isPrimary) ?? p.images?.[0];
  return cover?.thumbnailUrl || cover?.imageUrl || p.primaryImageUrl || undefined;
}
