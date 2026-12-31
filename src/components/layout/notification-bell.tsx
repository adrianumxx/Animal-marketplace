"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { api, type NotificationEntry } from "@/lib/api-client";

const REFRESH_MS = 60_000;

export function NotificationBell({ locale }: { locale: string }) {
  const t = useTranslations("menu");
  const [items, setItems] = useState<NotificationEntry[]>([]);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    // A missed refresh is repaired by the next one.
    const load = () => api.notifications.list().then((r) => { setItems(r.notifications); setUnread(r.unread); }).catch(() => undefined);
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const onOpenChange = (open: boolean) => {
    if (!open || unread === 0) return;
    api.notifications.markRead().then(() => setUnread(0)).catch(() => undefined); // the badge stays until it succeeds
  };

  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <Popover.Trigger aria-label={`${t("notifications")}${unread ? ` (${unread})` : ""}`} className="relative w-10 h-10 flex items-center justify-center rounded-full text-[var(--t-text)] hover:bg-[var(--t-fill-strong)]">
        <Bell size={18} aria-hidden />
        {unread > 0 && <span aria-hidden className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-[var(--color-accent-strong)] text-white text-[11px] leading-4 font-bold text-center">{unread > 9 ? "9+" : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} aria-label={t("notifications")} className="z-[var(--z-modal)] w-80 max-w-[calc(100vw-1.5rem)] max-h-96 overflow-y-auto rounded-2xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-2 shadow-[var(--shadow-md)]">
          {items.length === 0 && <p className="text-sm text-[var(--t-text-secondary)] text-center py-8">{t("noNotifications")}</p>}
          {items.map((item) => (
            <Popover.Close asChild key={item.id}>
              <Link href={`/${locale}${item.link ?? "/account"}`} className="block rounded-xl px-3 py-2.5 hover:bg-[var(--t-fill)]">
                <span className={`block text-sm text-[var(--t-text)] ${item.read ? "" : "font-bold"}`}>{item.title}</span>
                {item.body && <span className="block text-sm text-[var(--t-text-secondary)] mt-0.5">{item.body}</span>}
                <span className="block text-xs text-[var(--t-text-muted)] mt-1">{new Date(item.created_at).toLocaleDateString(locale)}</span>
              </Link>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
