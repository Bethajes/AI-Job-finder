import { t } from "@/i18n";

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

export function formatDateTime(value?: string | null): string {
  if (!value) return "";
  const time = new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${formatDate(value)}, ${time}`;
}

/** "2024-03" as "Mar 2024". */
export function formatMonth(month: string): string {
  const [year, number] = month.split("-");
  return `${t(MONTHS[Number(number) - 1])} ${year}`;
}
