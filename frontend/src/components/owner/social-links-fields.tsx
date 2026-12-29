import { useState } from "react";
import { TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { SOCIAL_PLATFORMS, type SocialLinks, type SocialPlatform } from "@/lib/social-links";

interface Props {
  links: SocialLinks;
  onChange: (platform: SocialPlatform, value: string) => void;
  /** Errors by field name, like "socialLinks.facebook". */
  errors: Record<string, string>;
}

/** A button for each platform. A tap opens its field, so the form stays short. */
export function SocialLinksFields({ links, onChange, errors }: Props) {
  const [opened, setOpened] = useState<SocialPlatform[]>([]);
  // The field to put the cursor in: only one that was just opened by a tap.
  const lastOpened = opened[opened.length - 1];
  const isOpen = (id: SocialPlatform) => opened.includes(id) || Boolean(links[id]);
  const closed = SOCIAL_PLATFORMS.filter(({ id }) => !isOpen(id));

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-stone-800">Social media (optional)</p>
        <p className="mt-0.5 text-sm text-stone-500">Customers can open these pages from their card.</p>
      </div>

      {SOCIAL_PLATFORMS.filter(({ id }) => isOpen(id)).map(({ id, label, hint, placeholder }) => (
        <TextField
          key={id}
          label={label}
          hint={hint}
          value={links[id] ?? ""}
          onChange={(value) => {
            // Keeps the field open while it is empty.
            if (!opened.includes(id)) setOpened((old) => [id, ...old]);
            onChange(id, value);
          }}
          error={errors[`socialLinks.${id}`]}
          placeholder={placeholder}
          autoFocus={id === lastOpened}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      ))}

      {closed.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {closed.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-label={`Add ${label}`}
              onClick={() => setOpened((old) => [...old, id])}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Icon name={id} className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
