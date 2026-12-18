import { SearchField } from "@/components/ui/search-field";
import { SelectPill } from "@/components/ui/select-pill";
import type { CustomerFilter, CustomerQuery, CustomerSort } from "@/lib/owner-api";

export const FILTER_LABELS: Record<CustomerFilter, string> = {
  all: "All customers",
  ready: "Free item ready",
  one_away: "One visit left",
  inactive: "Not visited for 15 days",
};

const SORT_LABELS: Record<CustomerSort, string> = {
  recent: "Last visit first",
  visits: "Most visits first",
  name: "Name A to Z",
};

interface Props {
  query: CustomerQuery;
  onChange: (change: Partial<CustomerQuery>) => void;
}

/** Clean search input with clearly labeled filter and sort controls below it. */
export function CustomerSearch({ query, onChange }: Props) {
  return (
    <div className="space-y-2.5">
      <SearchField
        label="Search name or mobile number"
        value={query.search}
        onChange={(search) => onChange({ search })}
      />

      <div className="grid grid-cols-2 gap-2.5">
        <SelectPill
          icon="filter"
          label="Filter customers"
          options={FILTER_LABELS}
          value={query.filter}
          isChanged={query.filter !== "all"}
          onChange={(filter) => onChange({ filter })}
        />
        <SelectPill
          icon="sort"
          label="Sort customers"
          options={SORT_LABELS}
          value={query.sort}
          isChanged={query.sort !== "recent"}
          onChange={(sort) => onChange({ sort })}
        />
      </div>
    </div>
  );
}
