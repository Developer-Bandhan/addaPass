"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/ui/icon";
import { readTutorial } from "@/lib/tutorial";

const FRAME =
  "group/video relative aspect-video w-full overflow-hidden rounded-[20px] bg-[#140d09] select-none sm:rounded-[26px]";

const YOUTUBE = "https://www.youtube-nocookie.com";

/** How much of the video must be on the screen before it plays by itself. */
const IN_VIEW = 0.5;

/**
 * The tutorial video. It plays by itself, without sound, once it is on the screen, and stops
 * when it leaves. A mouse moves the round play button around; a click anywhere plays or pauses.
 * YouTube loads only once the video is on the screen, so the page stays fast.
 */
export function TutorialVideo() {
  const tutorial = readTutorial();
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pausedByUser = useRef(false);

  const [hasLoaded, setHasLoaded] = useState(false); // YouTube is put in the page
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const hasVideo = tutorial.kind !== "none";

  const youtube = (func: string) =>
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), YOUTUBE);

  const play = () => {
    if (tutorial.kind === "file") videoRef.current?.play().catch(() => {});
    if (tutorial.kind === "youtube") {
      if (hasLoaded) youtube("playVideo");
      else setHasLoaded(true); // it starts by itself (autoplay=1)
      setIsPlaying(true);
    }
  };
  const pause = () => {
    if (tutorial.kind === "file") videoRef.current?.pause();
    if (tutorial.kind === "youtube") {
      youtube("pauseVideo");
      setIsPlaying(false);
    }
  };

  // The play and pause above change with every render; the observer needs the latest ones.
  const controls = useRef({ play, pause });
  useEffect(() => {
    controls.current = { play, pause };
  });

  // Plays when it comes on the screen, without sound, and pauses when it goes. Not again after
  // the visitor paused it.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !hasVideo) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!pausedByUser.current) controls.current.play();
        } else controls.current.pause();
      },
      { threshold: IN_VIEW },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [hasVideo]);

  const toggle = () => {
    if (!hasVideo) return;
    pausedByUser.current = isPlaying;
    if (isPlaying) pause();
    else play();
  };

  const toggleSound = () => {
    const muted = !isMuted;
    setIsMuted(muted);
    if (tutorial.kind === "file" && videoRef.current) videoRef.current.muted = muted;
    if (tutorial.kind === "youtube") youtube(muted ? "mute" : "unMute");
  };

  useFollow(frameRef, buttonRef);

  return (
    <div
      ref={frameRef}
      className={`${FRAME} ${hasVideo ? "cursor-pointer" : ""}`}
      onClick={toggle}
    >
      {tutorial.kind === "file" && (
        <video
          ref={videoRef}
          src={tutorial.src}
          poster={tutorial.poster ?? undefined}
          muted
          playsInline
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={(e) => {
            const video = e.currentTarget;
            setProgress(video.duration ? video.currentTime / video.duration : 0);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {tutorial.kind === "youtube" &&
        (hasLoaded ? (
          <iframe
            ref={iframeRef}
            src={`${YOUTUBE}/embed/${tutorial.id}?autoplay=1&mute=1&playsinline=1&controls=0&rel=0&modestbranding=1&enablejsapi=1`}
            title="AddaPass tutorial"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            // Clicks go to our own buttons on top.
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        ) : (
          // A picture from YouTube; next/image would need the YouTube address in the config.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://i.ytimg.com/vi/${tutorial.id}/hqdefault.jpg`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ))}

      {!hasVideo && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(60%_80%_at_30%_20%,rgba(194,65,12,0.45),transparent),radial-gradient(50%_70%_at_80%_90%,rgba(251,191,36,0.3),transparent)]"
        />
      )}

      {/* Darker while paused, so the button stands out. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-black/25 transition-opacity duration-300 ${isPlaying ? "opacity-0" : "opacity-100"}`}
      />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <button
          ref={buttonRef}
          type="button"
          disabled={!hasVideo}
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          aria-label={isPlaying ? "Pause the tutorial video" : "Play the tutorial video"}
          // Clear, with only a thin light ring: the video shows through as it is.
          className={`pointer-events-auto relative flex h-28 w-28 cursor-pointer items-center justify-center rounded-full bg-white/8 text-white ring-[1.5px] ring-white/70 transition-[opacity,scale,background-color] duration-300 will-change-transform ring-inset hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-default sm:h-32 sm:w-32 ${
            isPlaying ? "scale-90 opacity-0 group-hover/video:opacity-100 focus-visible:opacity-100" : "scale-100 opacity-100"
          }`}
        >
          {/* The narrow font of the page's big headings. */}
          <span className="headline text-[26px] tracking-[0.04em] [text-shadow:0_2px_12px_rgba(0,0,0,0.45)] sm:text-[30px]">
            {isPlaying ? "Pause" : "Play"}
          </span>
        </button>
      </div>

      {hasVideo ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSound();
          }}
          className="absolute bottom-3 left-3 flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-black/55 px-3.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white sm:bottom-4 sm:left-4"
        >
          <Icon name={isMuted ? "soundOff" : "soundOn"} className="h-4.5 w-4.5" />
          {isMuted ? "Tap for sound" : "Sound on"}
        </button>
      ) : (
        <p className="pointer-events-none absolute inset-x-0 bottom-5 mx-auto w-fit rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white backdrop-blur">
          Video coming soon
        </p>
      )}

      {tutorial.kind === "file" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/15" aria-hidden="true">
          <div className="h-full bg-brand" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </div>
  );
}

/** How fast the button catches up with the mouse. Higher is faster; at 6 it takes about 0.6 s. */
const SPEED = 6;

/**
 * Moves the button after the mouse inside the frame, a little behind it, and back to the middle
 * when the mouse leaves. Not for touch, and not for people who turned motion off.
 */
function useFollow(frameRef: RefObject<HTMLDivElement | null>, buttonRef: RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    const frame = frameRef.current;
    const button = buttonRef.current;
    if (!frame || !button || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = { x: 0, y: 0 };
    // A point between the mouse and the button: the button follows it, and it follows the mouse.
    // Two soft steps instead of one make the button start and stop gently.
    const mid = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let frameId = 0;
    let lastTime = 0;

    // transform (not translate) so the browser only moves the drawn button and never paints it
    // again, which made it shake.
    const draw = () => (button.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`);

    const step = (time: number) => {
      // The same speed on 60 Hz and 120 Hz screens: the part of the way depends on the time.
      const seconds = Math.min((time - (lastTime || time)) / 1000, 0.05);
      lastTime = time;
      const part = 1 - Math.exp(-SPEED * seconds);
      mid.x += (target.x - mid.x) * part;
      mid.y += (target.y - mid.y) * part;
      at.x += (mid.x - at.x) * part;
      at.y += (mid.y - at.y) * part;
      const isDone = Math.abs(target.x - at.x) < 0.1 && Math.abs(target.y - at.y) < 0.1;
      if (isDone) {
        mid.x = at.x = target.x;
        mid.y = at.y = target.y;
      }
      draw();
      frameId = isDone ? 0 : requestAnimationFrame(step);
      if (isDone) lastTime = 0;
    };
    const goTo = (x: number, y: number) => {
      target.x = x;
      target.y = y;
      if (!frameId) frameId = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = frame.getBoundingClientRect();
      goTo(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
    };
    const leave = () => goTo(0, 0);

    frame.addEventListener("pointermove", move);
    frame.addEventListener("pointerleave", leave);
    return () => {
      frame.removeEventListener("pointermove", move);
      frame.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frameId);
    };
  }, [frameRef, buttonRef]);
}