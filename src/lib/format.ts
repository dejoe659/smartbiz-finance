export const APP_TIMEZONE = "Africa/Lagos";

/** Format a number as Nigerian Naira, e.g. ₦1,250,000.50 */
export function formatNaira(value: number | string): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(Number(value));
}

/** Nigerian date format (DD/MM/YYYY) in Africa/Lagos time. */
export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: APP_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}
