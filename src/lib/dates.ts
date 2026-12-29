export function shortDate(iso: string, timeZone = "UTC"): string {
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(iso));
  }
}

/** True while a time capsule date is still ahead. */
export const isAhead = (iso: string | null | undefined) => !!iso && Date.parse(iso) > Date.now();

export const daysLeft = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));

/** Midnight tonight on this device, used by demo mode. */
export function nextMidnight(): string {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d.toISOString();
}

/** <input type="date"> speaks in local days; the database keeps an exact moment. */
export const dayToIso = (day: string) => (day ? new Date(`${day}T00:00:00`).toISOString() : null);

export function isoToDay(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
