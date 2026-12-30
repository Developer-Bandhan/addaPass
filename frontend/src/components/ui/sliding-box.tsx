"use client";

import { useState } from "react";

// The side in front moves first, the side behind follows: the box stretches, then closes up.
const FRONT = "280ms cubic-bezier(0.3, 0.7, 0.2, 1)";
const BEHIND = "340ms cubic-bezier(0.3, 0.7, 0.2, 1) 120ms";

interface Props {
  /** The chosen button, from 0. Nothing is shown for -1. */
  index: number;
  count: number;
}

/**
 * The white box behind the chosen button of a switch. Put it first in a `relative` row of
 * equally wide buttons with `gap-1`; the buttons are `relative` too, to stay on top of it.
 */
export function SlidingBox({ index, count }: Props) {
  const [last, setLast] = useState({ index, toRight: true });
  if (last.index !== index) setLast({ index, toRight: index > last.index });
  if (index < 0) return null;

  // One step is a button and the 0.25rem gap after it.
  const inset = (steps: number) => `calc((100% + 0.25rem) * ${steps / count})`;

  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 rounded-[inherit] bg-white shadow-xs motion-reduce:transition-none!"
      style={{
        left: inset(index),
        right: inset(count - 1 - index),
        transition: last.toRight
          ? `right ${FRONT}, left ${BEHIND}`
          : `left ${FRONT}, right ${BEHIND}`,
      }}
    />
  );
}
