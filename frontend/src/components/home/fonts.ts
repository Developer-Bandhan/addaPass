import { Bricolage_Grotesque } from "next/font/google";

/** The narrow font of the big headings on the home page. Used through the `headline` class. */
export const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  variable: "--font-display",
  display: "swap",
});
