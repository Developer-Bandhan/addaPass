import type { Shop } from "@/lib/owner-api";
import { foodKind, type PosterSettings } from "@/lib/poster";
import { PosterPhoto } from "./poster-photo";

/** Pictures without a background, drawn by us, for shops that sell no momo. */
export const FOOD_DRAWING = { coffee: "/poster/coffee.webp", meal: "/poster/meal.webp" };

/**
 * An owner's photo, like a printed picture with soft corners. Never in a circle (user decision,
 * 2026-12-31): that cut off the sides of the photo.
 */
export const PhotoCard = ({ poster, className }: { poster: PosterSettings; className: string }) => (
  <div
    className={`aspect-square overflow-hidden rounded-[3cqw] border-[1cqw] border-white bg-white shadow-[0_2cqw_4cqw_-1cqw_rgba(30,0,0,0.65)] ${className}`}
  >
    {poster.photoUrl && <PosterPhoto url={poster.photoUrl} x={poster.photoX} size={poster.photoSize} />}
  </div>
);

/** What a round plate shows when the owner has no photo: the momo photo, or our drawing. */
export function RoundFood({ shop }: { shop: Shop }) {
  const kind = foodKind(shop);
  if (kind === "momo") return <PosterPhoto url="/poster/momo-round.jpg" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={FOOD_DRAWING[kind]} alt="" className="h-[74%] w-[74%] object-contain" />;
}

interface Props {
  shop: Shop;
  poster: PosterSettings;
  /**
   * Place and size of the ready pictures without a background, which stand on the poster itself.
   * Left out: they are on the round plate too.
   */
  cutOut?: { momo: string; drawing: string };
  /** Place, height and ring colour of the round plate, only for designs without `cutOut`. */
  round?: string;
  /** Place and height of the owner's photo */
  photo: string;
}

/** The food: the owner's photo, the momo basket, or a drawing. */
export function PosterFood({ shop, poster, cutOut, round = "", photo }: Props) {
  const kind = foodKind(shop);
  if (poster.photoUrl) return <PhotoCard poster={poster} className={`absolute ${photo}`} />;
  if (cutOut) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={kind === "momo" ? "/poster/momo-board.webp" : FOOD_DRAWING[kind]}
        alt=""
        className={`absolute max-w-none ${kind === "momo" ? cutOut.momo : cutOut.drawing}`}
      />
    );
  }
  return (
    <div
      className={`absolute flex aspect-square items-center justify-center overflow-hidden rounded-full border-[1.3cqw] bg-[radial-gradient(circle,#fff3dc_0%,#e9b25a_85%)] shadow-[0_2cqw_4cqw_-1cqw_rgba(30,0,0,0.65)] ${round}`}
    >
      <RoundFood shop={shop} />
    </div>
  );
}
