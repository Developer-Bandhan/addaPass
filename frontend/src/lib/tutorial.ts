/**
 * The tutorial video on the home page. Put ONE of these here:
 * - a YouTube link, like "https://youtu.be/abc123XYZ00" or "https://www.youtube.com/watch?v=abc123XYZ00"
 * - a video file put in frontend/public, like "/home/tutorial.mp4" (keep it small: the server is small)
 * Leave it empty and the page shows "Video coming soon".
 */
export const TUTORIAL_VIDEO = "/home/tutorial.mp4";

/** A picture shown before the file plays, put in frontend/public. Not needed for YouTube. */
export const TUTORIAL_POSTER = "/home/tutorial-poster.jpg";

export type Tutorial =
  | { kind: "youtube"; id: string }
  | { kind: "file"; src: string; poster: string | null }
  | { kind: "none" };

/** What kind of video TUTORIAL_VIDEO is. */
export function readTutorial(value = TUTORIAL_VIDEO): Tutorial {
  const text = value.trim();
  if (!text) return { kind: "none" };
  const youtube = text.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  if (youtube) return { kind: "youtube", id: youtube[1] };
  return { kind: "file", src: text, poster: TUTORIAL_POSTER.trim() || null };
}
