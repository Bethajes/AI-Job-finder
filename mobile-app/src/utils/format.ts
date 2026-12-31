const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatSalaryRange(
  salaryMin: number | null,
  salaryMax: number | null,
  currency: string,
): string {
  if (salaryMin == null && salaryMax == null) return 'Negotiable';
  if (salaryMin != null && salaryMax != null && salaryMin !== salaryMax) {
    return `${currency} ${formatNumber(salaryMin)} to ${formatNumber(salaryMax)}`;
  }
  if (salaryMin == null) return `Up to ${currency} ${formatNumber(salaryMax ?? 0)}`;
  if (salaryMax == null) return `From ${currency} ${formatNumber(salaryMin)}`;
  return `${currency} ${formatNumber(salaryMin)}`;
}

export function formatDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${formatDate(isoDate)}, ${time}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_OPTIONS = MONTHS.map((label, index) => ({
  value: String(index + 1).padStart(2, '0'),
  label,
}));

/** "2024-03" as "Mar 2024". */
export function formatMonth(month: string): string {
  const [year, number] = month.split('-');
  return `${MONTHS[Number(number) - 1] ?? ''} ${year}`.trim();
}

/** The years that someone can pick, newest first. */
export function yearOptions(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const year = String(to - index);
    return { value: year, label: year };
  });
}

export function placeOf(job: {
  work_arrangement?: string;
  is_remote: boolean;
  location: string | null;
}): string {
  if (job.is_remote) return 'Remote';
  const place = job.location ?? 'Ethiopia';
  return job.work_arrangement === 'hybrid' ? `${place}, hybrid` : place;
}
