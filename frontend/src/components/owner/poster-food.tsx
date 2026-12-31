import type { Shop } from "@/lib/owner-api";
import { foodKind, type PosterSettings } from "@/lib/poster";
import { PosterPhoto } from "./poster-photo";

/** Pictures without a background, drawn by us, for shops that sell no momo. */
export const FOOD_DRAWING = { coffee: "/poster/coffee.webp", meal: "/poster/meal.webp" };

/** What a round plate shows: the owner's photo, the momo photo, or our drawing. */
export function RoundFood({ shop, poster }: { shop: Shop; poster: PosterSettings }) {
  const kind = foodKind(shop);
  if (poster.photoUrl) {
    return <PosterPhoto url={poster.photoUrl} x={poster.photoX} size={poster.photoSize} />;
  }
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
  /** Place, height and ring colour of the round plate. An owner's photo is always on it: it has a background. */
  round: string;
}

/** The food: the owner's photo, the momo basket, or a drawing. */
export function PosterFood({ shop, poster, cutOut, round }: Props) {
  const kind = foodKind(shop);
  if (cutOut && !poster.photoUrl) {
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
      <RoundFood shop={shop} poster={poster} />
    </div>
  );
}
