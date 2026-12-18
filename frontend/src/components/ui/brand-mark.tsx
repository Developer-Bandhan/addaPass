interface Props {
  subtitle?: string;
}

/** The logo: a tea cup (adda) with the side cuts and the tear line of a ticket (pass). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="17" fill="#c2410c" />
      <g fill="none" stroke="#fff7ed" strokeWidth="3.4" strokeLinecap="round">
        <path d="M26.5 15.5c-2.8-2.6 2.8-4.6 0-7.5M37.5 15.5c-2.8-2.6 2.8-4.6 0-7.5" />
      </g>
      <path
        fill="#fff7ed"
        d="M14.6 24.3c-.3-2.4 1.4-4.3 3.8-4.3h27.2c2.4 0 4.1 1.9 3.8 4.3l-.95 7.2a4.8 4.8 0 0 0-1.2 9.2l-1.65 12.1c-.3 2.4-2.2 4.2-4.6 4.2H23c-2.4 0-4.3-1.8-4.6-4.2l-1.65-12.1a4.8 4.8 0 0 0-1.2-9.2Z"
      />
      <g fill="#c2410c">
        <circle cx="25" cy="36.2" r="1.8" />
        <circle cx="32" cy="36.2" r="1.8" />
        <circle cx="39" cy="36.2" r="1.8" />
      </g>
    </svg>
  );
}

/** Logo and name, for headers and login pages. */
export function BrandMark({ subtitle }: Props) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <LogoMark className="h-9 w-9 shrink-0" />
      <div className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-stone-900">AddaPass</span>
        {subtitle && <span className="block text-xs font-medium text-stone-500">{subtitle}</span>}
      </div>
    </div>
  );
}
