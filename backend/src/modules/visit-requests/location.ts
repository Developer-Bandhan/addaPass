import { AppError } from '../../utils/app-error';
import type { Shop } from '../shops/shop.model';

/** Where a phone says it is. Only used for the check, never saved. */
export interface Position {
  latitude: number;
  longitude: number;
  /** The phone's own guess of how many metres it may be wrong. */
  accuracy: number;
}

/**
 * GPS is never exact, and less so inside a building. The metres a phone says it may be wrong are
 * added to the distance the owner chose, but at most this many.
 */
const MAX_EXTRA_M = 30;

const EARTH_RADIUS_M = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Metres between two places (haversine). */
export function distance(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Throws unless the phone is at the shop. */
export function requireAtShop(shop: Shop, position: Position): void {
  const { latitude, longitude, visitRadius } = shop;
  if (latitude === null || longitude === null) {
    throw new AppError(409, 'NO_SHOP_LOCATION', 'This shop has not set its location yet.');
  }
  const metres = distance({ latitude, longitude }, position);
  if (metres <= visitRadius + Math.min(position.accuracy, MAX_EXTRA_M)) return;
  // The phone sent only a rough area, so it cannot be said that the customer is somewhere else.
  if (position.accuracy > MAX_EXTRA_M && metres <= visitRadius + position.accuracy) {
    throw new AppError(
      400,
      'LOCATION_NOT_EXACT',
      'Your phone gave only a rough location. Turn on GPS and precise location, go near the door and try again.',
    );
  }
  throw new AppError(
    403,
    'NOT_AT_SHOP',
    'You are too far from the shop. Go to the counter and try again.',
  );
}
