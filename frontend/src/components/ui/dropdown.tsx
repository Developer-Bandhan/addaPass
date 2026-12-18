"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";

interface DropdownProps<T extends string> {
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  /** Read out for the button when it has no visible label. */
  label?: string;
  /** Attributes from Field, so its label belongs to the button. */
  fieldProps?: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
  /** Classes of the button. Gets `data-open` while the list is shown. */
  className: string;
  /** What the button shows. Default: the chosen option and an arrow. */
  children?: ReactNode;
}

const GAP = 6;
const EDGE = 8;

/**
 * A button that opens a list to choose one option. Works like a native select: arrow keys,
 * Enter, Escape, and a tap outside closes it. The list is drawn on top of everything, so a
 * box with hidden overflow cannot cut it.
 */
export function Dropdown<T extends string>({
  options,
  value,
  onChange,
  label,
  fieldProps,
  className,
  children,
}: DropdownProps<T>) {
  const listId = useId();
  const keys = Object.keys(options) as T[];
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<{ top: number; left: number; minWidth: number; isUp: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  function open() {
    setActive(Math.max(0, keys.indexOf(value)));
    setIsOpen(true);
  }

  function close(focusButton = true) {
    setIsOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }

  function choose(key: T) {
    if (key !== value) onChange(key);
    close();
  }

  // Place the list below the button, or above it when there is no room below.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const button = buttonRef.current!.getBoundingClientRect();
    const list = listRef.current!;
    const width = Math.max(list.offsetWidth, button.width);
    const height = list.offsetHeight;
    const isUp = button.bottom + GAP + height > innerHeight - EDGE && button.top - GAP - height > EDGE;
    setPlace({
      top: isUp ? button.top - GAP - height : button.bottom + GAP,
      left: Math.max(EDGE, Math.min(button.left, innerWidth - width - EDGE)),
      minWidth: button.width,
      isUp,
    });
  }, [isOpen]);

  // Keys work in the list once it is shown. A hidden list cannot take the focus.
  useEffect(() => {
    if (isOpen && place) listRef.current?.focus({ preventScroll: true });
  }, [isOpen, place]);

  // A tap outside, scrolling the page or turning the phone closes it.
  useEffect(() => {
    if (!isOpen) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!listRef.current?.contains(target) && !buttonRef.current?.contains(target)) close(false);
    };
    const away = (event: Event) => {
      // A resize comes from the window, which is not a Node; scrolling inside the list is fine.
      const target = event.target;
      if (!(target instanceof Node) || !listRef.current?.contains(target)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    addEventListener("scroll", away, true);
    addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", outside);
      removeEventListener("scroll", away, true);
      removeEventListener("resize", away);
    };
  }, [isOpen]);

  function onButtonKey(event: KeyboardEvent) {
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      open();
    }
  }

  function onListKey(event: KeyboardEvent) {
    const move = (to: number) => {
      event.preventDefault();
      setActive((to + keys.length) % keys.length);
    };
    if (event.key === "ArrowDown") move(active + 1);
    else if (event.key === "ArrowUp") move(active - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(keys.length - 1);
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(keys[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") close(false);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        {...fieldProps}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        data-open={isOpen || undefined}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={onButtonKey}
        className={`group ${className}`}
      >
        {children ?? (
          <>
            <span className="truncate">{options[value]}</span>
            <Chevron />
          </>
        )}
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <m.ul
                ref={listRef}
                id={listId}
                role="listbox"
                tabIndex={-1}
                aria-label={label}
                aria-labelledby={label ? undefined : fieldProps?.id}
                aria-activedescendant={`${listId}-${active}`}
                onKeyDown={onListKey}
                initial={{ opacity: 0, scale: 0.97, y: place?.isUp ? 4 : -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                style={{
                  top: place?.top ?? 0,
                  left: place?.left ?? 0,
                  minWidth: place?.minWidth,
                  visibility: place ? "visible" : "hidden",
                  transformOrigin: place?.isUp ? "bottom" : "top",
                }}
                className="fixed z-50 max-h-[min(20rem,60vh)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden w-max max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border border-stone-200/90 bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(28,25,23,0.25)] focus:outline-none"
              >
                {keys.map((key, i) => {
                  const isChosen = key === value;
                  return (
                    <li
                      key={key}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={isChosen}
                      onPointerEnter={() => setActive(i)}
                      onClick={() => choose(key)}
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 text-sm transition-colors ${
                        i === active ? "bg-stone-100" : ""
                      } ${isChosen ? "font-semibold text-stone-900" : "text-stone-700"}`}
                    >
                      {options[key]}
                      <Icon
                        name="check"
                        className={`h-4 w-4 shrink-0 text-stone-900 ${isChosen ? "" : "invisible"}`}
                      />
                    </li>
                  );
                })}
              </m.ul>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

/** The arrow of a dropdown button. Turns over while the list is open. */
export const Chevron = () => (
  <svg
    viewBox="0 0 20 20"
    fill="currentColor"
    className="h-4 w-4 shrink-0 opacity-60 transition-transform duration-200 group-data-open:rotate-180"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
      clipRule="evenodd"
    />
  </svg>
);
