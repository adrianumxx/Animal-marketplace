"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { api } from "@/lib/api-client";

const MIN_MESSAGE_LENGTH = 10;

/** Only for signed-in people: name and email come from the account, so they are not asked again. */
export function InquiryForm({ listingId }: { listingId: string }) {
  const t = useTranslations("inbox");
  const tl = useTranslations("listing");
  const locale = useLocale();
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (message.trim().length < MIN_MESSAGE_LENGTH) return setError(t("tooShort"));
    setBusy(true);
    setError("");
    try {
      const { id } = await api.inquiries.create({ listing_id: listingId, message: message.trim(), buyer_phone: phone.trim() || undefined });
      setConversationId(id);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (conversationId) {
    return (
      <div role="status" className="text-center py-4">
        <CheckCircle2 className="mx-auto mb-3 text-[var(--t-teal-text)]" size={32} aria-hidden />
        <p className="font-bold text-[var(--t-text)] mb-4">{t("inquirySent")}</p>
        <Link href={`/${locale}/messages?c=${conversationId}`} className="btn-primary inline-flex">{t("openConversation")}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="inquiry-message" className="block text-sm font-semibold text-[var(--t-text)] mb-1.5">{tl("inquiryMessage")}</label>
        <textarea id="inquiry-message" rows={5} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)}
          placeholder={tl("inquiryPlaceholder")} aria-invalid={Boolean(error)} aria-describedby={error ? "inquiry-error" : undefined}
          className="input-dark !h-auto py-3 w-full resize-none" />
      </div>
      <div>
        <label htmlFor="inquiry-phone" className="block text-sm font-semibold text-[var(--t-text)] mb-1.5">{tl("inquiryPhone")}</label>
        <input id="inquiry-phone" type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className="input-dark w-full" />
      </div>
      {error && <p id="inquiry-error" role="alert" className="text-sm text-[var(--t-accent-text)]">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full inline-flex items-center justify-center gap-2 disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
        {busy ? t("sending") : tl("inquirySubmit")}
      </button>
    </form>
  );
}
