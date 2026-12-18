interface Props {
  name: string;
  url: string | null;
  /** Size classes. The first letter scales with the box. */
  className?: string;
}

/** The shop's logo, or its first letter when there is none. */
export function ShopLogo({ name, url, className = "h-16 w-16" }: Props) {
  const box = `${className} shrink-0 rounded-2xl`;
  if (url) {
    // Already shrunk before upload, so next/image has nothing to add.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`${box} border border-zinc-200 bg-white object-contain`} />;
  }
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`${box} bg-brand print:[print-color-adjust:exact]`}>
      <text x="32" y="42" textAnchor="middle" fontSize="28" fontWeight="700" fill="#fff">
        {[...name.trim()][0]?.toUpperCase() ?? "?"}
      </text>
    </svg>
  );
}
