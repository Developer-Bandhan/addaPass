"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { readTutorial } from "@/lib/tutorial";

const FRAME =
  "relative aspect-video w-full overflow-hidden rounded-2xl bg-[#140d09] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-white/10 sm:rounded-3xl";

/** The tutorial video. YouTube loads only after a tap, so the page stays fast. */
export function TutorialVideo() {
  const tutorial = readTutorial();
  const [isPlaying, setIsPlaying] = useState(false);

  if (tutorial.kind === "file") {
    return (
      <div className={FRAME}>
        <video
          src={tutorial.src}
          poster={tutorial.poster ?? undefined}
          controls
          playsInline
          preload="metadata"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  if (tutorial.kind === "youtube" && isPlaying) {
    return (
      <div className={FRAME}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${tutorial.id}?autoplay=1&rel=0&modestbranding=1`}
          title="AddaPass tutorial"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    );
  }

  const isReady = tutorial.kind === "youtube";
  return (
    <div className={FRAME}>
      {isReady ? (
        // A picture from YouTube; next/image would need the YouTube address in the config.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://i.ytimg.com/vi/${tutorial.id}/hqdefault.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(60%_80%_at_30%_20%,rgba(194,65,12,0.45),transparent),radial-gradient(50%_70%_at_80%_90%,rgba(251,191,36,0.3),transparent)]"
        />
      )}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <button
          type="button"
          disabled={!isReady}
          onClick={() => setIsPlaying(true)}
          aria-label="Play the tutorial video"
          className="group relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-full bg-white text-brand shadow-xl transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-default disabled:hover:scale-100 sm:h-24 sm:w-24"
        >
          {isReady && (
            <span className="absolute inset-0 animate-ping rounded-full bg-white/40 [animation-duration:2.2s] motion-reduce:hidden" />
          )}
          <Icon name="play" className="relative ml-1 h-8 w-8 sm:h-10 sm:w-10" />
        </button>
        {!isReady && (
          <p className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white backdrop-blur">
            Video coming soon
          </p>
        )}
      </div>
    </div>
  );
}
