import { ApiError } from "./api";

export interface Position {
  latitude: number;
  longitude: number;
  /** How many metres it may be wrong */
  accuracy: number;
}

const MESSAGES: Record<number, string> = {
  1: "Location is blocked. Allow location for this site in your browser settings, then try again.",
  2: "Your phone could not find its location. Turn on GPS and try again.",
  3: "Finding your location took too long. Please try again.",
};

/** Asks the phone where it is. The browser asks the person first. */
export function getPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new ApiError(0, "NO_LOCATION", "This browser cannot share your location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        }),
      (err) => reject(new ApiError(0, "NO_LOCATION", MESSAGES[err.code] ?? MESSAGES[2])),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}
