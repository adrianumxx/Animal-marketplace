"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";

interface ConfirmButtonProps { title: string; text: string; confirmLabel: string; cancelLabel: string; onConfirm: () => Promise<void>; className?: string; children: React.ReactNode }

export function ConfirmButton({ title, text, confirmLabel, cancelLabel, onConfirm, className, children }: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    await onConfirm();
    setBusy(false);
    setOpen(false);
  };
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={className}>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-black/50" />
        <Dialog.Content className="fixed z-[var(--z-modal)] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-6">
          <Dialog.Title className="text-lg font-bold text-[var(--t-text)]">{title}</Dialog.Title>
          <Dialog.Description className="text-sm text-[var(--t-text-secondary)] mt-2">{text}</Dialog.Description>
          <div className="flex justify-end gap-2 mt-6">
            <Dialog.Close className="btn-secondary">{cancelLabel}</Dialog.Close>
            <button type="button" onClick={confirm} disabled={busy} className="btn-primary disabled:opacity-60">{confirmLabel}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
