import { isAmharic, t } from "@/i18n";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

/** Without the year, for charts. */
export function formatDay(value: string): string {
  const date = new Date(value);
  return `${date.getDate()} ${t(MONTHS[date.getMonth()])}`;
}

export const formatDate = (value?: string | null) =>
  value ? `${formatDay(value)} ${new Date(value).getFullYear()}` : "";

/** The same day on the server and in every browser. */
export function formatDateInEthiopia(value?: string | null): string {
  if (!value) return "";
  const date = new Date(new Date(value).getTime() + 3 * 60 * 60 * 1000);
  return `${date.getUTCDate()} ${t(MONTHS[date.getUTCMonth()])} ${date.getUTCFullYear()}`;
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "";
  const time = new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${formatDate(value)}, ${time}`;
}

/** In Amharic also on the 12-hour Ethiopian clock, because 09:00 alone could be read as 15:00. */
export function formatInterview(value: string): string {
  const time = formatDateTime(value);
  if (!isAmharic()) return time;
  const inEthiopia = new Date(new Date(value).getTime() + 3 * 60 * 60 * 1000);
  const hour = inEthiopia.getUTCHours();
  const part = ["ከሌሊቱ", "ከጠዋቱ", "ከቀኑ", "ከምሽቱ"][Math.floor(hour / 6)];
  const minutes = String(inEthiopia.getUTCMinutes()).padStart(2, "0");
  return `${time} (በኢትዮጵያ ሰዓት አቆጣጠር ${part} ${(hour + 6) % 12 || 12}:${minutes})`;
}

/** "2024-03" as "Mar 2024". */
export function formatMonth(month: string): string {
  const [year, number] = month.split("-");
  return `${t(MONTHS[Number(number) - 1])} ${year}`;
}
