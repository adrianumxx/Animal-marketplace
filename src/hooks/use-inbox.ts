"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, isSignedOut, type ConversationHead, type ConversationSummary, type ThreadMessage } from "@/lib/api-client";
import { currentLoginPath } from "@/lib/return-to";

const REFRESH_MS = 20_000;
type Thread = { conversation: ConversationHead; messages: ThreadMessage[] };

export function useInbox(locale: string, activeId: string | null) {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [threads, setThreads] = useState<Record<string, Thread>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      // The thread comes first: opening it marks its messages as read, which the list then reflects.
      if (activeId) {
        const thread = await api.conversations.thread(activeId);
        setThreads((all) => ({ ...all, [activeId]: thread }));
      }
      const list = await api.conversations.list();
      setConversations(list.conversations);
      setError("");
    } catch (cause) {
      if (isSignedOut(cause)) router.replace(currentLoginPath(locale));
      else setError((cause as Error).message);
    }
  }, [activeId, locale, router]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, REFRESH_MS);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [load]);

  const send = async (body: string) => {
    if (!activeId) return;
    const { message } = await api.conversations.send(activeId, body);
    setThreads((all) => ({ ...all, [activeId]: { ...all[activeId], messages: [...all[activeId].messages, message] } }));
  };

  const confirmVisit = async () => {
    if (!activeId) return;
    try {
      await api.conversations.confirmVisit(activeId);
    } catch (cause) {
      toast.error((cause as Error).message);
    }
    await load();
  };

  return { conversations, thread: activeId ? threads[activeId] ?? null : null, error, reload: load, send, confirmVisit };
}
