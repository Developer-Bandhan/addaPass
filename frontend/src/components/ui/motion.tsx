"use client";

import {
  AnimatePresence,
  domAnimation,
  LazyMotion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, type ReactNode } from "react";

/*
 * Animations of the whole app. Things that only appear use the CSS classes in globals.css:
 * `stagger`, `animate-rise`, `animate-fade` and `animate-pop`. Use Reveal for something that
 * opens and closes, and SmoothHeight for a box whose content changes.
 */

const SMOOTH = { duration: 0.4, ease: [0.45, 0, 0.2, 1] } as const;
/** For people who turned animations off on their phone. */
const STILL = { duration: 0 };

/** Around the whole app. Loads only the small part of the animation library. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

interface RevealProps {
  isOpen: boolean;
  /** The space below it in pixels, when the parent has a `space-y-*` class. */
  gap?: number;
  /** Seconds to wait first, when other things are drawn at the same moment. */
  delay?: number;
  children: ReactNode;
}

/** Opens and closes its content, and moves everything below it along. */
export function Reveal({ isOpen, gap = 0, delay = 0, children }: RevealProps) {
  const isStill = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const setOverflow = (value: "clip" | "visible") => {
    if (box.current) box.current.style.overflow = value;
  };
  const transition = isStill ? STILL : { ...SMOOTH, delay };
  const closed = { height: 0, marginBottom: 0, opacity: 0 };
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <m.div
          ref={box}
          // "clip", not "hidden": a box with the focus inside must not scroll.
          className="overflow-clip"
          initial={closed}
          animate={{
            height: "auto",
            marginBottom: gap,
            opacity: 1,
            transition,
          }}
          exit={{ ...closed, transition }}
          // Only cut off while it moves: shadows and focus rings reach outside the box.
          onAnimationStart={() => setOverflow("clip")}
          onAnimationComplete={() => setOverflow("visible")}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}

/** A box that grows and shrinks smoothly when its content changes. */
export function SmoothHeight({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      // Set on the element itself: the height is only for show, so React need not draw again.
      if (outer.current && inner.current) {
        outer.current.style.height = `${inner.current.offsetHeight}px`;
      }
    });
    if (inner.current) observer.observe(inner.current);
    return () => observer.disconnect();
  }, []);

  return (
    // The small padding leaves room for the focus rings of inputs.
    <div
      ref={outer}
      className="-m-1 overflow-clip transition-[height] duration-400 ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none"
    >
      <div ref={inner} className="p-1">
        {children}
      </div>
    </div>
  );
}
