"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { VisitStatus } from "@/components/messages/visit-status";
import { ClientRating } from "@/components/reviews/client-rating";
import { EmptyState } from "@/components/ui/empty-state";
import { useInbox } from "@/hooks/use-inbox";
import type { ConversationHead, ConversationSummary, ThreadMessage } from "@/lib/api-client";

export function Inbox() {
  const t = useTranslations("inbox");
  const tb = useTranslations("browse");
  const locale = useLocale();
  const router = useRouter();
  const activeId = useSearchParams().get("c");
  const { conversations, thread, error, reload, send, confirmVisit } = useInbox(locale, activeId);
  const select = (id: string | null) => router.push(`/${locale}/messages${id ? `?c=${id}` : ""}`);

  return (
    <div className="max-w-6xl mx-auto sm:px-6 py-5">
      <h1 className="text-2xl font-bold text-[var(--t-text)] px-4 sm:px-0 mb-4">{t("title")}</h1>
      {error && (
        <div role="alert" className="flex items-center justify-between gap-4 mx-4 sm:mx-0 mb-4 rounded-xl border border-[var(--t-border-hover)] px-4 py-2 text-sm text-[var(--t-text)]">
          {t("loadError")} <button type="button" onClick={reload} className="btn-secondary text-sm">{t("retry")}</button>
        </div>
      )}
      {!conversations ? !error && <div aria-hidden className="skeleton h-96 rounded-2xl" />
        : conversations.length === 0 ? <div className="px-4 sm:px-0"><EmptyState title={t("empty")} hint={t("emptyHint")} action={{ href: `/${locale}/search`, label: tb("heading") }} /></div>
        : (
          <div className="grid md:grid-cols-[320px_1fr] h-[calc(100dvh-10rem)] min-h-96 border-y sm:border border-[var(--t-border)] sm:rounded-2xl overflow-hidden">
            <ConversationList items={conversations} activeId={activeId} onSelect={select} />
            <div className={`${activeId ? "flex" : "hidden md:flex"} flex-col min-h-0 min-w-0`}>
              {thread ? <Thread key={thread.conversation.id} head={thread.conversation} messages={thread.messages} onBack={() => select(null)} onSend={send} onConfirmVisit={confirmVisit} />
                : <p className="m-auto text-sm text-[var(--t-text-secondary)]">{t("select")}</p>}
            </div>
          </div>
        )}
    </div>
  );
}

function ConversationList({ items, activeId, onSelect }: { items: ConversationSummary[]; activeId: string | null; onSelect: (id: string) => void }) {
  const t = useTranslations("inbox");
  return (
    <ul className={`${activeId ? "hidden md:block" : "block"} overflow-y-auto bg-[var(--t-surface)] md:border-r border-[var(--t-border)]`}>
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onSelect(item.id)} aria-current={activeId === item.id} className={`w-full text-left px-4 py-3.5 border-b border-[var(--t-border)] hover:bg-[var(--t-fill)] ${activeId === item.id ? "bg-[var(--t-fill-strong)]" : ""}`}>
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[var(--t-text)] truncate">{item.counterpart}</span>
              {item.unread > 0 && <span aria-label={t("unread", { count: item.unread })} className="min-w-5 h-5 px-1 rounded-full bg-[var(--color-accent-strong)] text-white text-xs font-bold flex items-center justify-center">{item.unread}</span>}
            </span>
            <span className="block text-xs text-[var(--t-text-muted)] truncate mt-0.5">{item.listing_title}</span>
            <span className="block text-sm text-[var(--t-text-secondary)] truncate mt-0.5">{item.last_message}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Thread({ head, messages, onBack, onSend, onConfirmVisit }: { head: ConversationHead; messages: ThreadMessage[]; onBack: () => void; onSend: (body: string) => Promise<void>; onConfirmVisit: () => Promise<void> }) {
  const t = useTranslations("inbox");
  const locale = useLocale();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages.length]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSend(draft.trim());
      setDraft("");
    } catch {
      setFailed(true); // the text stays in the box
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--t-border)]">
        <button type="button" onClick={onBack} aria-label={t("back")} className="md:hidden w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-[var(--t-text)]"><ArrowLeft size={18} /></button>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[var(--t-text)] truncate">{head.counterpart}</h2>
          {head.listing_id && <Link href={`/${locale}/listings/${head.listing_id}`} className="text-sm text-[var(--t-accent-text)] hover:underline">{head.listing_title}</Link>}
          {head.client_rating && <ClientRating {...head.client_rating} />}
        </div>
        <VisitStatus head={head} onConfirm={onConfirmVisit} />
      </div>
      <div ref={listRef} role="log" className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((message) => (
          <div key={message.id} className={`w-fit max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line break-words ${message.mine ? "ml-auto bg-[var(--t-text)] text-[var(--t-bg)]" : "bg-[var(--t-surface)] border border-[var(--t-border)] text-[var(--t-text)]"}`}>
            {message.body}
            <time dateTime={message.created_at} className="block text-xs mt-1 opacity-75">{new Date(message.created_at).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}</time>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="p-3 border-t border-[var(--t-border)]">
        {failed && <p role="alert" className="text-sm text-[var(--t-accent-text)] mb-2">{t("failed")}</p>}
        <div className="flex gap-2">
          <input aria-label={t("write")} placeholder={t("write")} maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} className="input-dark flex-1 min-w-0" />
          <button type="submit" aria-label={t("send")} disabled={!draft.trim() || busy} className="btn-primary !px-4 disabled:opacity-50"><Send size={16} aria-hidden /></button>
        </div>
      </form>
    </>
  );
}
