interface ChoicesProps {
  name: string;
  options: { id: string; title: string; note: string | null }[];
  value: string;
  onChange: (id: string) => void;
}

/** A list to choose one thing from, made for a dialog. */
export const Choices = ({ name, options, value, onChange }: ChoicesProps) => (
  <div className="mt-3 max-h-[45vh] space-y-2 overflow-y-auto p-0.5">
    {options.map((option) => (
      <label
        key={option.id}
        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-brand ${
          option.id === value ? "border-stone-900 ring-1 ring-stone-900" : "border-stone-200"
        }`}
      >
        <input
          type="radio"
          name={name}
          checked={option.id === value}
          onChange={() => onChange(option.id)}
          className="h-4.5 w-4.5 shrink-0 accent-stone-900"
        />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-stone-900">{option.title}</span>
          {option.note && <span className="block text-xs text-stone-500">{option.note}</span>}
        </span>
      </label>
    ))}
  </div>
);
