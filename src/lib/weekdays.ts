/** Monday first; the numbers match Date.getDay(), which is how opening hours are stored. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;
const A_SUNDAY = Date.UTC(2023, 0, 1);
const DAY_MS = 86_400_000;

export function weekdayName(weekday: number, locale: string): string {
  const name = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(A_SUNDAY + weekday * DAY_MS);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
