import { AppError } from '../../utils/app-error';
import type { BranchInfo } from '../branches/branch.service';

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

/**
 * Two branches whose distance from the phone differs by less than this cannot be told apart, so the
 * customer is asked. A phone that is less exact needs more.
 */
const UNCLEAR_M = 30;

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

/** Either the branch the phone is in, or the branches the customer has to choose from. */
export type FoundBranch =
  | { branch: BranchInfo; choices?: undefined }
  | { branch?: undefined; choices: BranchInfo[] };

/**
 * Finds the branch where the phone is, and throws when it is in none of them. `chosenId` is the
 * customer's answer to an earlier question. It only counts for branches that fit the place.
 */
export function findBranch(
  branches: BranchInfo[],
  position: Position,
  chosenId?: string | null,
): FoundBranch {
  const places = branches
    .flatMap((branch) =>
      branch.location ? [{ branch, metres: distance(branch.location, position) }] : [],
    )
    .sort((a, b) => a.metres - b.metres);
  if (places.length === 0) {
    throw new AppError(409, 'NO_SHOP_LOCATION', 'This shop has not set its location yet.');
  }
  const { accuracy } = position;
  const isWithin = (extra: number) => (place: (typeof places)[number]) =>
    place.metres <= place.branch.visitRadius + extra;

  const nearest = places.find(isWithin(Math.min(accuracy, MAX_EXTRA_M)));
  if (nearest) {
    const unclear = Math.max(UNCLEAR_M, accuracy);
    const choices = places
      .filter(({ metres }) => Math.abs(metres - nearest.metres) < unclear)
      .map(({ branch }) => branch);
    if (choices.length === 1) return { branch: nearest.branch };
    const chosen = choices.find((branch) => branch.id === chosenId);
    return chosen ? { branch: chosen } : { choices };
  }
  // The phone sent only a rough area, so it cannot be said that the customer is somewhere else.
  if (accuracy > MAX_EXTRA_M && places.some(isWithin(accuracy))) {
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
