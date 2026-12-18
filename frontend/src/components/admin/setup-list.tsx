"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Reveal } from "@/components/ui/motion";
import { useSave } from "@/hooks/use-save";
import { saveBilling } from "@/lib/admin-api";
import { Empty, Panel } from "./parts";

export interface SetupFormProps<T> {
  /** null for a new one */
  item: T | null;
  onSaved: () => void;
  onCancel: () => void;
}

interface Props<T> {
  title: string;
  /** Example: "/plans" */
  path: string;
  items: T[];
  emptyText: string;
  Form: ComponentType<SetupFormProps<T>>;
  /** Two lines about one item */
  name: (item: T) => string;
  detail: (item: T) => ReactNode;
  deleteText: string;
  onChanged: () => void;
}

/** A list that can be changed: the form opens in its place in the list. */
export function SetupList<T extends { id: string; isActive: boolean }>({
  title,
  path,
  items,
  emptyText,
  Form,
  name,
  detail,
  deleteText,
  onChanged,
}: Props<T>) {
  /** The id of the open form, or "new" */
  const [openId, setOpenId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<T | null>(null);
  const { busy, save } = useSave();
  const close = () => setOpenId(null);
  const saved = () => {
    close();
    onChanged();
  };

  async function remove() {
    if (!toDelete) return;
    const isDone = await save(() => saveBilling("DELETE", `${path}/${toDelete.id}`), "Deleted.");
    setToDelete(null);
    if (isDone) onChanged();
  }

  return (
    <Panel
      title={title}
      action={
        <Button variant="secondary" disabled={openId === "new"} onClick={() => setOpenId("new")} className="min-h-10! px-3.5! text-[13px]!">
          Add
        </Button>
      }
    >
      <Reveal isOpen={openId === "new"}>
        <div className="border-b border-stone-100 px-4 pt-3 pb-5 sm:px-5">
          <Form item={null} onSaved={saved} onCancel={close} />
        </div>
      </Reveal>
      {items.length === 0 && openId !== "new" && <Empty>{emptyText}</Empty>}
      <ul className="mt-1 divide-y divide-stone-100">
        {items.map((item) => (
          <li key={item.id} className="px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className={`min-w-0 ${item.isActive ? "" : "opacity-60"}`}>
                <p className="text-sm font-semibold break-words text-stone-900">
                  {name(item)}
                  {!item.isActive && <span className="font-medium text-stone-500"> (off)</span>}
                </p>
                <p className="text-[13px] break-words text-stone-500">{detail(item)}</p>
              </div>
              <div className="-mr-2 flex shrink-0">
                <TextButton onClick={() => setOpenId(openId === item.id ? null : item.id)}>
                  {openId === item.id ? "Close" : "Edit"}
                </TextButton>
                <TextButton onClick={() => setToDelete(item)}>Delete</TextButton>
              </div>
            </div>
            <Reveal isOpen={openId === item.id}>
              <div className="pt-3 pb-2">
                <Form item={item} onSaved={saved} onCancel={close} />
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        isOpen={toDelete !== null}
        title={toDelete ? `Delete ${name(toDelete)}?` : ""}
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={busy}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      >
        {deleteText}
      </ConfirmDialog>
    </Panel>
  );
}

export const TextButton = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="min-h-11 cursor-pointer rounded-lg px-2 text-[13px] font-semibold text-stone-600 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-stone-900"
  >
    {children}
  </button>
);
