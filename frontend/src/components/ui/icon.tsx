import type { ReactNode } from "react";

const line = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Line icons on a 24 by 24 grid. */
const ICONS = {
  check: <path {...line} strokeWidth="2.5" d="m5.5 12.5 4.25 4.25L18.5 8" />,
  search: <path {...line} d="m20 20-4.2-4.2M18 10.75a7.25 7.25 0 1 1-14.5 0 7.25 7.25 0 0 1 14.5 0Z" />,
  sort: (
    <>
      <path {...line} d="M3.5 6.5h9m5 0h3M3.5 12h3m5 0h9M3.5 17.5h9m5 0h3" />
      <circle cx="15" cy="6.5" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="15" cy="17.5" r="2" />
    </>
  ),
  filter: <path {...line} d="M4 4.5h16l-6.25 7.75v5L10.25 19.5v-7.25L4 4.5Z" />,
  phone: (
    <path
      {...line}
      d="M4 5.75C4 4.8 4.8 4 5.75 4h2.1c.8 0 1.5.55 1.7 1.33l.62 2.5c.15.63-.05 1.3-.54 1.73l-1 .9a12.5 12.5 0 0 0 4.9 4.9l.9-1c.43-.49 1.1-.69 1.73-.54l2.5.62c.78.2 1.33.9 1.33 1.7v2.1c0 .97-.78 1.75-1.75 1.75C10.65 20 4 13.35 4 5.75Z"
    />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.25" />
      <path {...line} d="M12 7.5V12l3 1.75" />
    </>
  ),
  pin: (
    <>
      <path {...line} d="M12 20.75s6.75-5.6 6.75-10.75a6.75 6.75 0 0 0-13.5 0c0 5.15 6.75 10.75 6.75 10.75Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  camera: (
    <>
      <path
        {...line}
        d="M3.75 8.75C3.75 7.8 4.5 7 5.5 7h2l1.25-2h6.5l1.25 2h2c1 0 1.75.8 1.75 1.75v8.5c0 1-.75 1.75-1.75 1.75h-13c-1 0-1.75-.75-1.75-1.75v-8.5Z"
      />
      <circle cx="12" cy="12.75" r="3.25" />
    </>
  ),
  bell: (
    <path
      {...line}
      d="M12 4a5.5 5.5 0 0 0-5.5 5.5c0 3.75-1.5 5.25-2.25 6h15.5c-.75-.75-2.25-2.25-2.25-6A5.5 5.5 0 0 0 12 4Zm-2 14.75a2.1 2.1 0 0 0 4 0"
    />
  ),
  "bell-off": (
    <path
      {...line}
      d="M8.2 5.3A5.5 5.5 0 0 1 17.5 9.5c0 3.75 1.5 5.25 2.25 6h-4M6.6 8.2a5.6 5.6 0 0 0-.1 1.3c0 3.75-1.5 5.25-2.25 6h9.5M10 18.75a2.1 2.1 0 0 0 4 0M4 4l16 16"
    />
  ),
  gift: (
    <path
      {...line}
      d="M4 8.5h16v3.75H4V8.5Zm1.25 3.75h13.5v7.5H5.25v-7.5ZM12 8.5v11.25M12 8.5S10.9 4.25 8.5 4.25a2.1 2.1 0 0 0 0 4.25H12Zm0 0s1.1-4.25 3.5-4.25a2.1 2.1 0 0 1 0 4.25H12Z"
    />
  ),
  arrow: <path {...line} strokeWidth="2" d="m9.5 6 6 6-6 6" />,
  qr: (
    <path
      {...line}
      d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h2.5v2.5H14V14Zm6 0v2.5M14 20h2.5m3.5-1v1"
    />
  ),
  whatsapp: (
    <>
      <path {...line} d="m3.75 20.25 1.2-4.1a8.25 8.25 0 1 1 3 2.95l-4.2 1.15Z" />
      <path
        {...line}
        d="M9 8.4c-.9.9-.5 2.6 1.4 4.6s3.7 2.4 4.6 1.5l.5-.6-1.7-1.2-.8.6c-.9-.3-1.9-1.3-2.2-2.2l.6-.8L10.2 8l-1.2.4Z"
      />
    </>
  ),
  edit: (
    <path
      {...line}
      d="M19.5 13.5v4.75c0 .97-.78 1.75-1.75 1.75h-12C4.78 20 4 19.22 4 18.25v-12c0-.97.78-1.75 1.75-1.75h4.75M9 15l.75-3.25 8-8a1.77 1.77 0 0 1 2.5 2.5l-8 8L9 15Z"
    />
  ),
  download: <path {...line} d="M12 4v11m0 0-4-4m4 4 4-4M4 15.5v2.75C4 19.22 4.78 20 5.75 20h12.5c.97 0 1.75-.78 1.75-1.75V15.5" />,
  sheet: (
    <path
      {...line}
      d="M14 3.5H7.25c-.97 0-1.75.78-1.75 1.75v13.5c0 .97.78 1.75 1.75 1.75h9.5c.97 0 1.75-.78 1.75-1.75V8L14 3.5Zm0 0V8h4.5M8.5 11.5h7v5.75h-7V11.5Zm0 2.9h7M12 11.5v5.75"
    />
  ),
  contacts: (
    <>
      <rect x="5.5" y="3.5" width="14" height="17" rx="2" />
      <circle cx="12.5" cy="10" r="2.25" />
      <path {...line} d="M8.75 16.5a3.8 3.8 0 0 1 7.5 0M3.75 7.5h3.5M3.75 12h3.5m-3.5 4.5h3.5" />
    </>
  ),
  chart: <path {...line} d="M4 20h16M6.75 16.5v-5m5.25 5V5m5.25 11.5V8.5" />,
  shop: (
    <path
      {...line}
      d="M5 11.5v7.25c0 .7.55 1.25 1.25 1.25h11.5c.7 0 1.25-.55 1.25-1.25V11.5M5 4h14l1.5 4.75a2.8 2.8 0 0 1-5.6.25 2.9 2.9 0 0 1-5.8 0 2.8 2.8 0 0 1-5.6-.25L5 4Zm4.5 16v-4.75h5V20"
    />
  ),
  people: (
    <path
      {...line}
      d="M9 11.25a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.75 19.5a6.25 6.25 0 0 1 12.5 0M15.5 4.6a3.5 3.5 0 0 1 0 6.3m2 3.4a6.25 6.25 0 0 1 3.75 5.2"
    />
  ),
  rupee: <path {...line} d="M6.5 4.5h11M6.5 9h11M6.5 4.5h3.25a4.5 4.5 0 0 1 0 9H6.5l7.5 6.25" />,
  chat: (
    <path
      {...line}
      d="M4.75 5h14.5c.97 0 1.75.78 1.75 1.75v8.5c0 .97-.78 1.75-1.75 1.75H12l-4.5 3.25V17H4.75C3.78 17 3 16.22 3 15.25v-8.5C3 5.78 3.78 5 4.75 5ZM7.5 9.5h9M7.5 12.5h5.5"
    />
  ),
  play: <path {...line} fill="currentColor" d="M8 5.5v13l10.5-6.5L8 5.5Z" />,
  pause: <path {...line} fill="currentColor" d="M7.5 5.5h3v13h-3v-13Zm6 0h3v13h-3v-13Z" />,
  soundOff: <path {...line} d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3v-5Zm11.5.25 4.5 4.5m0-4.5-4.5 4.5" />,
  soundOn: <path {...line} d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3v-5Zm11-.75a4.5 4.5 0 0 1 0 6.5m2.5-9a8 8 0 0 1 0 11.5" />,
  shield: <path {...line} d="M12 3.75 5 6.5v5.25c0 4.25 3 7.5 7 8.5 4-1 7-4.25 7-8.5V6.5l-7-2.75Zm-3 8.5 2.25 2.25L15.5 10" />,
  lock: <path {...line} d="M6.5 10.5h11c.83 0 1.5.67 1.5 1.5v6.5c0 .83-.67 1.5-1.5 1.5h-11c-.83 0-1.5-.67-1.5-1.5V12c0-.83.67-1.5 1.5-1.5Zm2-.25V8a3.5 3.5 0 0 1 7 0v2.25" />,
  menu: <path {...line} strokeWidth="2" d="M4.5 7.5h15m-15 4.5h15m-15 4.5h15" />,
  close: <path {...line} strokeWidth="2" d="m6.5 6.5 11 11m0-11-11 11" />,
  plus: <path {...line} strokeWidth="2" d="M12 5.5v13M5.5 12h13" />,
  logout: <path {...line} d="M14.5 7V5.75C14.5 4.8 13.7 4 12.75 4h-6C5.8 4 5 4.8 5 5.75v12.5c0 .97.8 1.75 1.75 1.75h6c.97 0 1.75-.78 1.75-1.75V17M11 12h9m0 0-2.75-2.75M20 12l-2.75 2.75" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
