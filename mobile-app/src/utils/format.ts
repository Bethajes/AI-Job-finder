import { isAmharic, t, translate } from '../i18n';
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatSalaryRange(
  salaryMin: number | null,
  salaryMax: number | null,
  currency: string,
): string {
  if (salaryMin == null && salaryMax == null) return t('Negotiable');
  if (salaryMin != null && salaryMax != null && salaryMin !== salaryMax) {
    return t('{currency} {from} to {to}', {
      currency,
      from: formatNumber(salaryMin),
      to: formatNumber(salaryMax),
    });
  }
  if (salaryMin == null) return t('Up to {currency} {amount}', { currency, amount: formatNumber(salaryMax ?? 0) });
  if (salaryMax == null) return t('From {currency} {amount}', { currency, amount: formatNumber(salaryMin) });
  return `${currency} ${formatNumber(salaryMin)}`;
}

export function formatDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${t(MONTHS[date.getMonth()])} ${date.getFullYear()}`;
}

export function formatDateTime(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${formatDate(isoDate)}, ${time}`;
}

/** In Amharic also on the 12-hour Ethiopian clock, because 09:00 alone could be read as 15:00. */
export function formatInterview(isoDate: string): string {
  const time = formatDateTime(isoDate);
  if (!isAmharic()) return time;
  const inEthiopia = new Date(new Date(isoDate).getTime() + 3 * 60 * 60 * 1000);
  const hour = inEthiopia.getUTCHours();
  const part = ['ከሌሊቱ', 'ከጠዋቱ', 'ከቀኑ', 'ከምሽቱ'][Math.floor(hour / 6)];
  const minutes = String(inEthiopia.getUTCMinutes()).padStart(2, '0');
  return `${time} (በኢትዮጵያ ሰዓት አቆጣጠር ${part} ${(hour + 6) % 12 || 12}:${minutes})`;
}

export const MONTH_OPTIONS = MONTHS.map((month, index) => ({
  value: String(index + 1).padStart(2, '0'),
  get label() {
    return t(month);
  },
}));

/** "2024-03" as "Mar 2024". */
export function formatMonth(month: string): string {
  const [year, number] = month.split('-');
  const name = MONTHS[Number(number) - 1];
  return name ? `${t(name)} ${year}` : year;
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
  if (job.is_remote) return t('Remote');
  const place = translate(job.location ?? 'Ethiopia');
  return job.work_arrangement === 'hybrid' ? t('{place}, hybrid', { place }) : place;
}

/** With the region, unless the city has the same name, as Addis Ababa. */
export function fullPlaceOf(job: {
  is_remote: boolean;
  location: string | null;
  region: string | null;
}): string {
  if (job.is_remote) return t('Remote');
  const places = new Set([job.location, job.region].filter((place) => place != null));
  return [...places].map(translate).join(', ') || translate('Ethiopia');
}
