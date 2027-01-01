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

/** A reading this exact is used at once. */
const GOOD_M = 10;
/** The first reading is often rough. The phone gets this long to find a better one. */
const IMPROVE_MS = 8_000;

/** Asks the phone where it is, and takes the most exact of its readings. The browser asks the person first. */
export function getPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new ApiError(0, "NO_LOCATION", "This browser cannot share your location."));
      return;
    }
    let best: Position | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(timer);
      navigator.geolocation.clearWatch(watch);
    };
    const finish = (position: Position) => {
      stop();
      resolve(position);
    };
    const watch = navigator.geolocation.watchPosition(
      ({ coords: { latitude, longitude, accuracy } }) => {
        if (!best || accuracy < best.accuracy) best = { latitude, longitude, accuracy };
        if (best.accuracy <= GOOD_M) finish(best);
        else timer ??= setTimeout(() => best && finish(best), IMPROVE_MS);
      },
      (err) => {
        if (best) return; // the timer finishes with what was found
        stop();
        reject(new ApiError(0, "NO_LOCATION", MESSAGES[err.code] ?? MESSAGES[2]));
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}
