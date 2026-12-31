import { format } from "date-fns";

export const formatDate = (value?: string | null) =>
  value ? format(new Date(value), "d MMM yyyy") : "";

export const formatDateTime = (value?: string | null) =>
  value ? format(new Date(value), "d MMM yyyy, HH:mm") : "";

/** `job_moderate` becomes "Job moderate". */
export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
