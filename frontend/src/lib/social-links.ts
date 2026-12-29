import type { IconName } from "@/components/ui/icon";

export type SocialPlatform = "instagram" | "facebook" | "youtube" | "x" | "website";

/** Full addresses of the shop's pages. */
export type SocialLinks = Partial<Record<SocialPlatform, string>>;

/** In the order shown in the form and on the card. The icons have the same names. */
export const SOCIAL_PLATFORMS: {
  id: SocialPlatform & IconName;
  label: string;
  hint: string;
  placeholder: string;
}[] = [
  { id: "instagram", label: "Instagram", hint: "Your username or profile link.", placeholder: "momoshop" },
  { id: "facebook", label: "Facebook", hint: "Your page username or link.", placeholder: "momoshop" },
  { id: "youtube", label: "YouTube", hint: "Your handle or channel link.", placeholder: "@momoshop" },
  { id: "x", label: "X", hint: "Your username or profile link.", placeholder: "momoshop" },
  {
    id: "website",
    label: "Website",
    hint: "Your website, or your page on any other app.",
    placeholder: "https://momoshop.in",
  },
];
