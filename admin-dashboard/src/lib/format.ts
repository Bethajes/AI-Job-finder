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

/** `job_moderate` becomes "Job moderate". */
export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
