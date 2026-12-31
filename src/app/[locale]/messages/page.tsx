import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Inbox } from "@/components/messages/inbox";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "inbox" });
  return { title: t("title") };
}

export default function MessagesPage() {
  return <Suspense><Inbox /></Suspense>;
}
