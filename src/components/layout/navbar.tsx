"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu, MessageCircle, X } from "lucide-react";
import type { AppUser } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";

const SECTIONS = [["search", "browse"], ["breeders", "breeders"], ["shelters", "shelters"], ["vets", "vets"], ["pricing", "pricing"]] as const;
const ITEM = "inline-flex items-center min-h-10 px-3 rounded-full text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--t-fill-strong)]";

export function Navbar({ locale, user, onLogout }: { locale: string; user: AppUser | null; onLogout: () => void }) {
  const t = useTranslations("common.nav");
  const tm = useTranslations("menu");
  const pathname = usePathname();
  // Remembering the page the menu was opened on closes it as soon as the person navigates.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const capabilities = user?.capabilities ?? [];
  const personal = [
    capabilities.includes("seller") && { path: "dashboard", label: t("dashboard") },
    capabilities.includes("shelter") && { path: "dashboard/shelter", label: tm("shelterDashboard") },
    capabilities.includes("vet") && { path: "dashboard/vet", label: tm("vetDashboard") },
    user?.role === "admin" && { path: "admin", label: "Admin" },
  ].filter((item): item is { path: string; label: string } => Boolean(item));

  const link = (path: string, label: string, className = "") => {
    const href = `/${locale}/${path}`;
    const current = pathname === href;
    return (
      <Link key={path} href={href} aria-current={current ? "page" : undefined}
        className={cn(ITEM, current ? "text-[var(--t-text)] bg-[var(--t-fill-strong)]" : "text-[var(--t-text-secondary)] hover:text-[var(--t-text)]", className)}>
        {label}
      </Link>
    );
  };

  return (
    <header className="fixed inset-x-0 top-0 z-[var(--z-header)] bg-[var(--t-bg)] border-b border-[var(--t-border)]" onKeyDown={(e) => { if (e.key === "Escape") setOpenedOn(null); }}>
      <div className="max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center gap-2">
        <Logo locale={locale} />
        <nav className="hidden xl:flex items-center ml-6">{SECTIONS.map(([path, key]) => link(path, t(key)))}</nav>
        <div className="ml-auto flex items-center gap-1">
          {user && <NotificationBell locale={locale} />}
          {user && <Link href={`/${locale}/messages`} aria-label={tm("messages")} className="w-10 h-10 flex items-center justify-center rounded-full text-[var(--t-text)] hover:bg-[var(--t-fill-strong)]"><MessageCircle size={18} /></Link>}
          <div className="hidden sm:flex items-center gap-1"><ThemeToggle /><LanguageSwitcher currentLocale={locale} /></div>
          <div className="hidden xl:flex items-center gap-1">
            {personal.map(({ path, label }) => link(path, label))}
            {user ? link("account", tm("account")) : link("login", t("login"))}
            {user && <button type="button" onClick={onLogout} className={cn(ITEM, "text-[var(--t-text-secondary)]")}>{t("logout")}</button>}
            {personal.length === 0 && <Link href={`/${locale}/become-a-seller`} className="btn-primary !min-h-10 !py-2 text-sm whitespace-nowrap">{tm("listPet")}</Link>}
          </div>
          <button type="button" onClick={() => setOpenedOn(open ? null : pathname)} aria-expanded={open} aria-controls="mobile-menu" aria-label={tm(open ? "close" : "open")}
            className="xl:hidden w-11 h-11 flex items-center justify-center rounded-full text-[var(--t-text)] hover:bg-[var(--t-fill-strong)]">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" className="xl:hidden border-t border-[var(--t-border)] bg-[var(--t-surface)] max-h-[calc(100dvh-4rem)] overflow-y-auto p-4">
          <div className="grid">{SECTIONS.map(([path, key]) => link(path, t(key), "min-h-12"))}</div>
          <div className="grid border-t border-[var(--t-border)] mt-3 pt-3">
            {personal.map(({ path, label }) => link(path, label, "min-h-12"))}
            {user ? link("account", tm("account"), "min-h-12") : link("login", t("login"), "min-h-12")}
            {user && <button type="button" onClick={onLogout} className={cn(ITEM, "min-h-12 text-[var(--t-text-secondary)]")}>{t("logout")}</button>}
          </div>
          <div className="flex sm:hidden items-center gap-2 border-t border-[var(--t-border)] mt-3 pt-3"><ThemeToggle /><LanguageSwitcher currentLocale={locale} /></div>
          {personal.length === 0 && <Link href={`/${locale}/become-a-seller`} className="btn-primary flex justify-center mt-4">{tm("listPet")}</Link>}
        </nav>
      )}
    </header>
  );
}
