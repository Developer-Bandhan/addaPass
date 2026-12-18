import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export interface Column<T> {
  label: string;
  value: (row: T) => ReactNode;
  /** A date is wider than a number. */
  isWide?: boolean;
  /** There is no room for it on a tablet. Phones and computers show it. */
  isExtra?: boolean;
}

interface Props<T> {
  /** Heading of the first column, like "Shop" */
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  href: (row: T) => string;
  /** The first column: picture, name and one more line */
  picture: (row: T) => ReactNode;
  name: (row: T) => string;
  detail: (row: T) => string;
  isLoading?: boolean;
}

/**
 * A table on tablets and computers. On phones every row becomes a small block with the same
 * values below the name, so nothing is hidden and nothing scrolls sideways.
 */
export function DataList<T>({
  label,
  rows,
  columns,
  rowKey,
  href,
  picture,
  name,
  detail,
  isLoading = false,
}: Props<T>) {
  const widths = (shown: Column<T>[]) =>
    `minmax(0, 1fr) ${shown.map((c) => (c.isWide ? "7rem" : "4.75rem")).join(" ")} 1rem`;
  const template = {
    "--columns": widths(columns.filter((c) => !c.isExtra)),
    "--all-columns": widths(columns),
  } as CSSProperties;
  const grid = "md:grid md:grid-cols-(--columns) lg:grid-cols-(--all-columns) md:items-center md:gap-x-3";

  return (
    <div style={template} className={`transition-opacity ${isLoading ? "opacity-50" : ""}`}>
      <div
        aria-hidden="true"
        className={`hidden border-b border-stone-100 px-5 py-2.5 text-xs font-medium text-stone-500 ${grid}`}
      >
        <span>{label}</span>
        {columns.map((column) => (
          <span key={column.label} className={`text-right ${column.isExtra ? "md:max-lg:hidden" : ""}`}>
            {column.label}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-stone-100">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <Link
              href={href(row)}
              className={`relative block px-4 py-3.5 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-900 sm:px-5 md:py-3 ${grid}`}
            >
              <span className="flex min-w-0 items-center gap-3 pr-6 md:pr-0">
                {picture(row)}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-stone-900">
                    {name(row)}
                  </span>
                  <span className="block truncate text-[13px] tabular-nums text-stone-500">
                    {detail(row)}
                  </span>
                </span>
              </span>
              <span className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1.5 md:contents">
                {columns.map((column) => (
                  <span
                    key={column.label}
                    className={`flex justify-between gap-2 text-[13px] tabular-nums text-stone-900 md:block md:text-right md:text-sm ${
                      column.isExtra ? "md:max-lg:hidden" : ""
                    }`}
                  >
                    <span className="text-stone-500 md:sr-only">{column.label}</span>
                    <span className="font-medium whitespace-nowrap md:font-normal">
                      {column.value(row)}
                    </span>
                  </span>
                ))}
              </span>
              <Icon
                name="arrow"
                className="absolute top-6 right-3.5 h-4 w-4 text-stone-300 md:static"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A round first letter, for people. */
export const Initial = ({ name }: { name: string }) => (
  <span
    aria-hidden="true"
    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold text-stone-600 uppercase"
  >
    {Array.from(name.trim())[0] ?? "?"}
  </span>
);
