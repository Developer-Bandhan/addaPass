"use client";

import { useState } from "react";
import { DESIGNS } from "@/components/owner/poster-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { setPosterVisible, type PosterChoice } from "@/lib/admin-api";
import type { Shop } from "@/lib/owner-api";
import { READY_POSTER, readyTexts } from "@/lib/poster";
import { Loading, Panel } from "./parts";

/** An example shop for the pictures. Only what a poster shows. */
const example = (name: string, rewardText: string) => {
  const shop = {
    name,
    logoUrl: null,
    phone: "9876543210",
    rewardText,
    rewardImageUrl: null,
    visitsRequired: 5,
    extraRewards: [],
  } as Partial<Shop> as Shop;
  return { shop, texts: readyTexts(shop) };
};

/** Without the owner's own photo the food picture depends on the kind of shop (foodKind in lib/poster.ts). */
const EXAMPLES = {
  momo: { label: "Momo shop", ...example("Momo Corner", "1 Plate Momo") },
  coffee: { label: "Tea or coffee", ...example("Coffee shop", "1 Black Coffee") },
  other: { label: "Other food", ...example("Biryani House", "1 Chicken Biryani") },
};
type Example = keyof typeof EXAMPLES;

/** On Settings: which wall poster designs the shop owners can choose. */
export function PosterDesigns() {
  const { data, error, retry } = useAdminData<{ posters: PosterChoice[] }>("/settings/posters");
  const [hiding, setHiding] = useState<PosterChoice | null>(null);
  const [kind, setKind] = useState<Example>("momo");
  const { shop, texts } = EXAMPLES[kind];
  const { busy, save } = useSave();
  const posters = data?.posters ?? [];
  const visible = posters.filter((poster) => poster.isVisible).length;

  async function change({ design, isVisible }: PosterChoice) {
    const { name } = DESIGNS[design];
    await save(
      () => setPosterVisible(design, !isVisible),
      isVisible ? `${name} is hidden from owners.` : `Owners can choose ${name} now.`,
    );
    setHiding(null);
    retry();
  }

  return (
    <Panel title="Wall posters">
      <div className="space-y-4 px-4 pb-5 sm:px-5">
        <p className="text-[13px] leading-relaxed text-stone-500">
          Owners see only the posters that are on. At least one stays on. The food picture changes with
          the kind of shop. An owner&apos;s own photo takes its place, in a round frame on most posters.
        </p>
        <div
          role="radiogroup"
          aria-label="Example shop"
          className="flex w-fit rounded-lg bg-stone-100 p-0.5 text-xs font-semibold"
        >
          {(Object.keys(EXAMPLES) as Example[]).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={kind === key}
              onClick={() => setKind(key)}
              className={`min-h-9 cursor-pointer rounded-md px-2.5 focus-visible:outline-2 focus-visible:outline-stone-900 ${
                kind === key ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"
              }`}
            >
              {EXAMPLES[key].label}
            </button>
          ))}
        </div>
        {error && <LoadFailed message={error} onRetry={retry} />}
        {!data && !error && <Loading heights={["h-56"]} />}
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {posters.map((poster) => {
            const { design, isVisible, shops } = poster;
            const { name, Sheet } = DESIGNS[design];
            return (
              <li key={design} className="min-w-0">
                <div
                  inert
                  className={`overflow-hidden rounded-lg border border-stone-200 transition ${isVisible ? "" : "opacity-40 grayscale"}`}
                >
                  <Sheet shop={shop} logoUrl={null} texts={texts} poster={{ ...READY_POSTER, design }} />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isVisible}
                  aria-label={`${name}: show to owners`}
                  disabled={busy || (isVisible && visible === 1)}
                  onClick={() => (isVisible ? setHiding(poster) : change(poster))}
                  className="mt-2 flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-stone-900">{name}</span>
                    <span className="block text-xs text-stone-500">
                      {isVisible ? "On" : "Hidden"}
                      {shops > 0 && ` · ${shops} ${shops === 1 ? "shop" : "shops"}`}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${isVisible ? "bg-green-700" : "bg-stone-300"}`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${isVisible ? "translate-x-4" : ""}`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <ConfirmDialog
        isOpen={hiding !== null}
        title={hiding ? `Hide ${DESIGNS[hiding.design].name}?` : ""}
        confirmLabel="Hide"
        confirmVariant="danger"
        busy={busy}
        onConfirm={() => hiding && change(hiding)}
        onClose={() => setHiding(null)}
      >
        Owners can no longer choose this poster.
        {hiding && hiding.shops > 0 &&
          ` ${hiding.shops} ${hiding.shops === 1 ? "shop uses" : "shops use"} it now and will see another design with the same shop details. Their own texts are kept, and come back when you turn it on again.`}
      </ConfirmDialog>
    </Panel>
  );
}
