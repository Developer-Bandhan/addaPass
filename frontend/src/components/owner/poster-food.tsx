import type { Shop } from "@/lib/owner-api";
import { foodSymbol, type PosterSettings } from "@/lib/poster";
import { PosterPhoto } from "./poster-photo";

interface Props {
  shop: Shop;
  poster: PosterSettings;
  /** Place and height of the cut-out momo basket, which runs off the right side of the paper. */
  basket?: string;
  /** Place, height and ring colour of a round picture. */
  round: string;
}

/** The food: the owner's photo, the momo basket or a symbol. */
export function PosterFood({ shop, poster, basket, round }: Props) {
  const symbol = foodSymbol(shop);
  const isMomo = !poster.photoUrl && symbol === "momo";
  if (isMomo && basket) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/poster/momo-board.webp" alt="" className={`absolute max-w-none ${basket}`} />
    );
  }
  return (
    <div
      className={`absolute flex aspect-square items-center justify-center overflow-hidden rounded-full border-[1.3cqw] bg-[radial-gradient(circle,#fff3dc_0%,#e9b25a_85%)] text-[28cqw] shadow-[0_2cqw_4cqw_-1cqw_rgba(30,0,0,0.65)] ${round}`}
    >
      {poster.photoUrl ? (
        <PosterPhoto url={poster.photoUrl} x={poster.photoX} size={poster.photoSize} />
      ) : isMomo ? (
        <PosterPhoto url="/poster/momo-round.jpg" />
      ) : (
        <span aria-hidden="true">{symbol}</span>
      )}
    </div>
  );
}
