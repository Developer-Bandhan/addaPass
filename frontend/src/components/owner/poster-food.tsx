import type { Shop } from "@/lib/owner-api";
import { foodKind, type PosterSettings } from "@/lib/poster";
import { hasBackground, PosterCutOut, PosterPhoto } from "./poster-photo";

/** Pictures without a background, drawn by us, for shops that sell no momo. */
export const FOOD_DRAWING = { coffee: "/poster/coffee.webp", meal: "/poster/meal.webp" };

const FADE = "[mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent),linear-gradient(transparent,#000_18%,#000_82%,transparent)] [mask-composite:intersect]";

/**
 * An owner's photo on Classic, Big bite and Royal: the food stands on the poster itself, without
 * a circle or a frame (user decision, 2026-12-31). A photo that still has its background gets faded edges.
 */
export function OwnPhoto({ poster, className }: { poster: PosterSettings; className: string }) {
  if (!poster.photoUrl) return null;
  const photo = { url: poster.photoUrl, x: poster.photoX, size: poster.photoSize };
  return (
    <div className={`${className} ${hasBackground(photo.url) ? FADE : ""}`}>
      {hasBackground(photo.url) ? (
        <PosterPhoto {...photo} />
      ) : (
        <PosterCutOut {...photo} className="origin-bottom object-bottom drop-shadow-[-0.8cqw_1cqw_1.2cqw_rgba(40,20,5,0.45)]" />
      )}
    </div>
  );
}

/** What the circle on Bold red and Red stripe shows: the owner's photo, the momo photo, or our drawing. */
export function RoundFood({ shop, poster }: { shop: Shop; poster: PosterSettings }) {
  if (poster.photoUrl) {
    const photo = { url: poster.photoUrl, x: poster.photoX, size: poster.photoSize };
    return hasBackground(photo.url) ? (
      <PosterPhoto {...photo} />
    ) : (
      <div className="h-[76%] w-[76%]">
        <PosterCutOut {...photo} />
      </div>
    );
  }
  const kind = foodKind(shop);
  if (kind === "momo") return <PosterPhoto url="/poster/momo-round.jpg" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={FOOD_DRAWING[kind]} alt="" className="h-[74%] w-[74%] object-contain" />;
}

interface Props {
  shop: Shop;
  poster: PosterSettings;
  /** Place and size of the ready pictures */
  cutOut: { momo: string; drawing: string };
  /** Place and size of the owner's photo */
  photo: string;
}

/** The food without a circle: the owner's photo, the momo basket, or a drawing. */
export function PosterFood({ shop, poster, cutOut, photo }: Props) {
  const kind = foodKind(shop);
  if (poster.photoUrl) return <OwnPhoto poster={poster} className={`absolute ${photo}`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={kind === "momo" ? "/poster/momo-board.webp" : FOOD_DRAWING[kind]}
      alt=""
      className={`absolute max-w-none ${kind === "momo" ? cutOut.momo : cutOut.drawing}`}
    />
  );
}
