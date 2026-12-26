import { AppError } from '../../utils/app-error';
import type { Shop } from '../shops/shop.model';

/** Where a phone says it is. Only used for the check, never saved. */
export interface Position {
  latitude: number;
  longitude: number;
  /** The phone's own guess of how many metres it may be wrong. */
  accuracy: number;
}

/** A customer this close is at the shop. */
export const SHOP_RADIUS_M = 150;
/** A phone inside a building is often wrong by some metres. It gets at most this much extra. */
const MAX_EXTRA_M = 150;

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
  const { latitude, longitude } = shop;
  if (latitude === null || longitude === null) {
    throw new AppError(409, 'NO_SHOP_LOCATION', 'This shop has not set its location yet.');
  }
  const metres = distance({ latitude, longitude }, position);
  if (metres <= SHOP_RADIUS_M + Math.min(position.accuracy, MAX_EXTRA_M)) return;
  // The phone sent only a rough area, so it cannot be said that the customer is somewhere else.
  if (position.accuracy > MAX_EXTRA_M && metres <= SHOP_RADIUS_M + position.accuracy) {
    throw new AppError(
      400,
      'LOCATION_NOT_EXACT',
      'Your phone gave only a rough location. Turn on GPS and precise location, then try again.',
    );
  }
  throw new AppError(
    403,
    'NOT_AT_SHOP',
    'You are not at the shop. A visit can be counted only at the shop.',
  );
}
