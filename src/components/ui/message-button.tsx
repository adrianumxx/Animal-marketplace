"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { MessageCircle, Loader2, X, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { currentLoginPath } from "@/lib/return-to";

type Target = { seller_id?: string; shelter_id?: string; vet_id?: string; listing_id?: string };
const MIN_MESSAGE_LENGTH = 10;

export function MessageButton({ target, recipientName, label, className }: {
  target: Target; recipientName: string; label?: string; className?: string;
}) {
  const t = useTranslations("inbox");
  const { locale } = useParams<{ locale: string }>();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onOpenChange = (next: boolean) => {
    if (next && !localStorage.getItem("pt_token")) return router.push(currentLoginPath(locale));
    setOpen(next);
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (body.trim().length < MIN_MESSAGE_LENGTH) return setError(t("tooShort"));
    setBusy(true);
    setError("");
    try {
      const { id } = await api.inquiries.create({ ...target, message: body.trim() });
      toast.success(t("sent"));
      router.push(`/${locale}/messages?c=${id}`);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger className={className ?? "btn-primary inline-flex items-center justify-center gap-2"}>
        <MessageCircle size={15} aria-hidden /> {label ?? t("send")}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-black/60" />
        <Dialog.Content className="fixed z-[var(--z-modal)] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-md bg-[var(--t-surface)] border border-[var(--t-border-hover)] rounded-2xl p-6">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="font-bold text-[var(--t-text)]">{t("to", { name: recipientName })}</Dialog.Title>
            <Dialog.Close aria-label={t("close")} className="w-10 h-10 -mt-2 -mr-2 flex items-center justify-center rounded-lg hover:bg-[var(--t-fill-strong)] text-[var(--t-text-secondary)]"><X size={18} /></Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-[var(--t-text-muted)] mb-4">{t("replyNote")}</Dialog.Description>
          <form onSubmit={send} noValidate>
            <label htmlFor="direct-message" className="block text-sm font-semibold text-[var(--t-text)] mb-1.5">{t("yourMessage")}</label>
            <textarea id="direct-message" value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000}
              aria-invalid={Boolean(error)} aria-describedby={error ? "direct-message-error" : undefined}
              className="input-dark !h-auto py-3 resize-none w-full" />
            {error && <p id="direct-message-error" role="alert" className="text-sm text-[var(--t-accent-text)] mt-1.5">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full mt-4 inline-flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
              {busy ? t("sending") : t("send")}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
