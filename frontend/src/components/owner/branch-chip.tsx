"use client";

import { Dropdown } from "@/components/ui/dropdown";
import { ALL_BRANCHES } from "@/lib/owner-api";
import { chipClass } from "./chip";
import { useOwner } from "./owner-context";

interface Props {
  value: string;
  onChange: (branchId: string) => void;
  /** Without "All branches": one has to be picked. */
  onlyOne?: boolean;
}

/** Picks a branch from a list, for any number of branches. A shop with one branch does not see it. */
export function BranchChip({ value, onChange, onlyOne = false }: Props) {
  const { branches } = useOwner().shop;
  if (branches.length < 2) return null;
  const options: Record<string, string> = {
    ...(onlyOne ? {} : { [ALL_BRANCHES]: "All branches" }),
    ...Object.fromEntries(branches.map(({ id, name, isOpen }) => [id, isOpen ? name : `${name} (closed)`])),
  };
  return (
    <Dropdown
      label={`Branch: ${options[value]}`}
      options={options}
      value={value}
      onChange={onChange}
      className={`${chipClass(!onlyOne && value !== ALL_BRANCHES)} max-w-full`}
    />
  );
}
