"use client";

import { useId, useState } from "react";
import { SectionTitle, WIDTH } from "@/components/home/section";
import { Icon } from "@/components/ui/icon";

const QUESTIONS: { q: string; a: string }[] = [
  {
    q: "How do my customers join?",
    a: "They scan the QR with their phone camera and it opens in the browser. The first time, they type their name and number, and the OTP we send to check it. After that, one scan is enough. They can also add AddaPass to their home screen to open their cards quickly.",
  },
  {
    q: "Do customers pay anything?",
    a: "Never. AddaPass is free for customers. Only the shop pays a small monthly fee.",
  },
  {
    q: "What do I need at my shop?",
    a: "Just an old phone or tablet for the counter, and your own phone to log in. No new machine and no technical knowledge needed. Staff can run the counter phone without your login.",
  },
  {
    q: "Can someone collect stamps from home?",
    a: "No. The counter QR changes every 30 seconds and works only for about a minute, so a photo shared on WhatsApp does not work. All counting happens on our server, and you choose a minimum gap between two visits.",
  },
  {
    q: "How do I give the free item?",
    a: "The customer taps Redeem and shows a ticket. Scan its QR with your phone, or tap Item given on their phone. The ticket has a live moving clock, so a screenshot cannot be used, and it works only once.",
  },
  {
    q: "Does it work on iPhone?",
    a: "Yes, on Android and iPhone. On iPhone, offers and alerts need the page added to the Home Screen first.",
  },
  {
    q: "Who owns my customer list?",
    // With the CSV download on again, say so here: "you can download the list as a CSV file any time".
    a: "You do. You see only your own shop's customers, and customer data is never sold.",
  },
  {
    q: "What if my plan ends?",
    a: "Your customers keep the free items they already earned, and nobody is told that the shop did not pay.",
  },
];

/**
 * Common questions, each one opens on a tap, one at a time. The answer slides open and closed:
 * its row in a grid grows from 0fr to 1fr, which the browser can animate (a height of auto it
 * cannot).
 */
export function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();

  return (
    <section id="faq" className={`${WIDTH} scroll-mt-24 py-20 lg:py-32`}>
      <SectionTitle eyebrow="Questions" title="Good to know" />
      <div className="mx-auto mt-10 max-w-3xl space-y-2.5 lg:mt-14">
        {QUESTIONS.map(({ q, a }, i) => {
          const isOpen = open === i;
          return (
            <div
              key={q}
              className={`rise-in-view rounded-2xl bg-white ring-1 ring-stone-200 transition-shadow duration-300 ${
                isOpen ? "shadow-[0_20px_40px_-28px_rgba(42,24,14,0.5)]" : ""
              }`}
            >
              <h3>
                <button
                  type="button"
                  id={`${id}-q${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`${id}-a${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-base font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {q}
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-[rotate,background-color,color] duration-300 ${
                      isOpen ? "rotate-45 bg-brand text-white" : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    <Icon name="plus" className="h-4 w-4" />
                  </span>
                </button>
              </h3>
              <div
                id={`${id}-a${i}`}
                role="region"
                aria-labelledby={`${id}-q${i}`}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-[15px] leading-relaxed text-stone-600">{a}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}