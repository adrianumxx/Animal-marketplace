/** Accept only paths inside the current language, so a crafted link cannot send people to another site after login. */
export function safeReturnPath(value: string | null | undefined, locale: string): string | null {
  if (!value || value.includes("\\") || value.includes("//")) return null;
  const isInternal = value === `/${locale}` || value.startsWith(`/${locale}/`);
  const isAuthPage = /^\/[a-z]{2}\/(login|register)(\/|\?|$)/.test(value);
  return isInternal && !isAuthPage ? value : null;
}

export function loginPath(locale: string, returnTo: string): string {
  const safe = safeReturnPath(returnTo, locale);
  return `/${locale}/login${safe ? `?next=${encodeURIComponent(safe)}` : ""}`;
}

/** Login address that brings the person back to the page they are on. */
export function currentLoginPath(locale: string): string {
  return loginPath(locale, `${window.location.pathname}${window.location.search}`);
}

export function homeForCapabilities(locale: string, capabilities: readonly string[] = []): string {
  if (capabilities.includes("seller")) return `/${locale}/dashboard`;
  if (capabilities.includes("shelter")) return `/${locale}/dashboard/shelter`;
  if (capabilities.includes("vet")) return `/${locale}/dashboard/vet`;
  return `/${locale}`;
}

/** Emailed links carry their token after the #, where servers never see it. */
export const tokenFromLink = () => window.location.hash.slice(1);
