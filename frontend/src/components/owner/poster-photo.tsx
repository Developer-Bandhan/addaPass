"use client";

import { useState } from "react";

interface PhotoProps {
  url: string;
  /** 0 shows the left side of a wide photo, 100 the right side. */
  x?: number;
  size?: number;
}

/** Poster photos saved since 2026-12-31 have no background. Those saved before are JPEG. */
export const hasBackground = (url: string) => url.endsWith(".jpg");

/** The food without a background, whole, standing at the bottom of its place. */
export function PosterCutOut({ url, x = 50, size = 100, className = "" }: PhotoProps & { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      style={{ transform: `translateX(${x - 50}%) scale(${size / 100})` }}
      className={`h-full w-full object-contain ${className}`}
    />
  );
}

/** The photo in its place on the poster; the parent has the height and the width. */
export function PosterPhoto({ url, x = 50, size = 100 }: PhotoProps) {
  // Height compared to width, known when the picture has loaded.
  const [ratio, setRatio] = useState(0);
  // This element is a size container, so 100cqw and 100cqh are its own width and height.
  const width = `max(100cqw, 100cqh / ${ratio || 1}) * ${size / 100}`;
  return (
    <div className="relative h-full w-full overflow-hidden [container-type:size]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={url}
        src={url}
        alt=""
        onLoad={(e) => setRatio(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)}
        style={{
          width: `calc(${width})`,
          height: `calc(${width} * ${ratio || 1})`,
          left: `calc((100cqw - ${width}) * ${x / 100})`,
          top: `calc((100cqh - ${width} * ${ratio || 1}) / 2)`,
          opacity: ratio ? 1 : 0,
        }}
        className="absolute max-w-none"
      />
    </div>
  );
}
