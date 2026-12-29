import { useEffect, useRef, type ReactNode, type RefObject } from "react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** The button it belongs to. The arrow points at it. */
  anchor: RefObject<HTMLElement | null>;
  /** The id of the title inside. */
  labelledBy: string;
  children: ReactNode;
}

/** Space to the sides of the screen, and between the button and the arrow, in px. */
const EDGE = 12;
const GAP = 12;
const MAX_WIDTH = 340;
const MAX_HEIGHT = 420;

/** Puts the box under the button, or above it when there is more room there. */
function place(box: HTMLElement, anchor: HTMLElement) {
  const button = anchor.getBoundingClientRect();
  const screenWidth = document.documentElement.clientWidth;
  const width = Math.min(MAX_WIDTH, screenWidth - 2 * EDGE);
  const middle = button.left + button.width / 2;
  const left = Math.max(EDGE, Math.min(middle - width / 2, screenWidth - EDGE - width));

  const below = window.innerHeight - button.bottom - GAP - EDGE;
  const above = button.top - GAP - EDGE;
  const isAbove = below < 280 && above > below;

  // Measured from the top of the page, so the box moves with the card when the page scrolls.
  box.style.top = `${window.scrollY + (isAbove ? button.top - GAP : button.bottom + GAP)}px`;
  box.style.left = `${left}px`;
  box.style.width = `${width}px`;
  box.style.transform = isAbove ? "translateY(-100%)" : "";
  box.style.transformOrigin = `${middle - left}px ${isAbove ? "100%" : "0"}`;
  box.style.setProperty("--arrow", `${middle - left}px`);
  box.style.setProperty("--room", `${Math.min(MAX_HEIGHT, isAbove ? above : below)}px`);
  box.dataset.side = isAbove ? "above" : "below";
}

/** A message box with an arrow to the button that opened it. Closes on Back, Escape or a tap outside. */
export function Bubble({ isOpen, onClose, anchor, labelledBy, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const box = ref.current;
    const button = anchor.current;
    if (!isOpen || !box || !button) return;
    const update = () => place(box, button);
    update();
    // A dialog is drawn over everything, so the card cannot cut it off.
    box.showModal();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      box.close();
    };
  }, [isOpen, anchor]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => !e.currentTarget.open && isOpen && onClose()}
      // The dialog has no padding, so a tap on the element itself is a tap outside the box.
      onClick={(e) => {
        e.stopPropagation(); // a card row under it must not open or close
        if (e.target === e.currentTarget) onClose();
      }}
      // drop-shadow, not box-shadow: it follows the arrow too.
      className="group pointer-events-none absolute m-0 max-w-none scale-90 overflow-visible bg-transparent text-left text-stone-900 opacity-0 drop-shadow-[0_10px_24px_rgba(0,0,0,0.35)] transition-[opacity,scale,display,overlay] transition-discrete duration-200 ease-out backdrop:bg-transparent open:pointer-events-auto open:scale-100 open:opacity-100 motion-reduce:transition-none starting:open:scale-90 starting:open:opacity-0"
    >
      <span
        aria-hidden="true"
        className="absolute left-(--arrow) h-5 w-5 -translate-x-1/2 rotate-45 rounded-[4px] bg-white group-data-[side=above]:-bottom-2 group-data-[side=below]:-top-2"
      />
      <div className="relative flex max-h-(--room) flex-col overflow-hidden rounded-3xl bg-white">{children}</div>
    </dialog>
  );
}
