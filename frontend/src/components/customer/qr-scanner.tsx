"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const SCAN_EVERY_MS = 200;
const FRAME_SIZE = 640;

/** The four corners that show where to hold the QR. */
const CORNERS = [
  "top-0 left-0 rounded-tl-2xl border-t-4 border-l-4",
  "top-0 right-0 rounded-tr-2xl border-t-4 border-r-4",
  "bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4",
  "right-0 bottom-0 rounded-br-2xl border-r-4 border-b-4",
];

type CameraState = "starting" | "on" | "blocked" | "unavailable";

/** Made for a dark background. Shows the back camera and reports every QR it sees, also the same one again. */
export function QrScanner({ onScan }: { onScan: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>("starting");
  const [attempt, setAttempt] = useState(0);
  const report = useEffectEvent(onScan);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      const video = videoRef.current!;
      try {
        // navigator.mediaDevices is missing without HTTPS.
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (stopped) return stop();
        video.srcObject = stream;
        await video.play();
      } catch (err) {
        if (stopped) return;
        const isBlocked = err instanceof DOMException && err.name === "NotAllowedError";
        setCamera(isBlocked ? "blocked" : "unavailable");
        return stop();
      }
      const { default: jsQR } = await import("jsqr");
      if (stopped) return;
      setCamera("on");

      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = FRAME_SIZE;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;

      const readFrame = () => {
        const side = Math.min(video.videoWidth, video.videoHeight);
        if (side > 0) {
          // The same middle square that the customer sees.
          const x = (video.videoWidth - side) / 2;
          const y = (video.videoHeight - side) / 2;
          context.drawImage(video, x, y, side, side, 0, 0, FRAME_SIZE, FRAME_SIZE);
          const frame = context.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE);
          const code = jsQR(frame.data, FRAME_SIZE, FRAME_SIZE, {
            inversionAttempts: "dontInvert",
          });
          if (code?.data) report(code.data);
        }
        if (!stopped) timer = setTimeout(readFrame, SCAN_EVERY_MS);
      };
      readFrame();
    }

    function stop() {
      stream?.getTracks().forEach((track) => track.stop());
    }

    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stop();
    };
  }, [attempt]);

  if (camera === "blocked" || camera === "unavailable") {
    return (
      <div className="rounded-2xl bg-white/8 px-5 py-7 text-center">
        <span className="mx-auto flex h-13 w-13 items-center justify-center rounded-full bg-white/10">
          <Icon name="camera" className="h-7 w-7" />
        </span>
        <p role="alert" className="mt-4 font-semibold text-balance">
          {camera === "blocked"
            ? "The camera is blocked. Allow it in your browser settings."
            : "The camera does not open on this page."}
        </p>
        <p className="mt-2 text-sm text-balance text-stone-300">
          Or open your phone&apos;s own camera, scan the QR on the counter, and tap Redeem there.
        </p>
        <Button
          variant="secondary"
          className="mt-5 w-full"
          onClick={() => {
            setCamera("starting");
            setAttempt(attempt + 1);
          }}
        >
          Try camera again
        </Button>
      </div>
    );
  }

  return (
    <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-2xl bg-black short:max-w-72">
      <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
      {camera === "on" ? (
        <div aria-hidden className="absolute inset-[14%]">
          {CORNERS.map((corner) => (
            <span key={corner} className={`absolute h-10 w-10 border-white ${corner}`} />
          ))}
        </div>
      ) : (
        <p className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-stone-300">
          <Icon name="camera" className="h-8 w-8" />
          Opening camera…
        </p>
      )}
    </div>
  );
}
