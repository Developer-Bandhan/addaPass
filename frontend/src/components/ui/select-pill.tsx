import { Chevron, Dropdown } from "@/components/ui/dropdown";
import { Icon, type IconName } from "@/components/ui/icon";

interface SelectPillProps<T extends string> {
  icon: IconName;
  label: string;
  options: Record<T, string>;
  value: T;
  /** Not the default choice: the pill turns dark, so a filter that is on is easy to see. */
  isChanged: boolean;
  onChange: (value: T) => void;
}

/** A small filter or sort button that opens a list. */
export function SelectPill<T extends string>({
  icon,
  label,
  options,
  value,
  isChanged,
  onChange,
}: SelectPillProps<T>) {
  return (
    <Dropdown
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      className={`flex min-h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-[13px] font-medium shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
        isChanged
          ? "border-[#2d2521] bg-[#2d2521] text-white"
          : "border-stone-200/90 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50 data-open:border-stone-300 data-open:bg-stone-50"
      }`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Icon name={icon} className="h-3.5 w-3.5 shrink-0 opacity-70" />
        <span className="truncate">{options[value]}</span>
      </span>
      <Chevron />
    </Dropdown>
  );
}
