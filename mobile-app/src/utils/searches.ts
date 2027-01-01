import { labelOf } from '../constants/labels';
import { translate } from '../i18n';
import { JobFilters, SavedSearchFilters } from '../types';
import { formatSalaryRange } from './format';

/**
 * The part of a search that also makes sense for jobs that are still to come, as
 * the API keeps it. Null when nothing is left.
 */
export function toSavedSearch(filters: JobFilters): SavedSearchFilters | null {
  const { days_ago: _age, sort_by: _order, ...wanted } = filters;
  const entries = Object.entries(wanted)
    .map(([name, value]) => [name, Array.isArray(value) ? [...value].sort() : value] as const)
    .filter(([, value]) => (Array.isArray(value) ? value.length > 0 : value));
  return entries.length ? Object.fromEntries(entries) : null;
}

export function isSameSearch(one: SavedSearchFilters, other: SavedSearchFilters): boolean {
  const text = (filters: SavedSearchFilters) => JSON.stringify(Object.entries(filters).sort());
  return text(one) === text(other);
}

/** "“driver” · Adama · Full time", in the language of the person. */
export function describeSearch(filters: SavedSearchFilters): string {
  const { salary_min = null, salary_max = null } = filters;
  return [
    filters.q && `“${filters.q}”`,
    filters.location && translate(filters.location),
    ...[
      ...(filters.work_arrangement ?? []),
      ...(filters.employment_type ?? []),
      ...(filters.experience_level ?? []),
      ...(filters.education_level ?? []),
    ].map(labelOf),
    (salary_min ?? salary_max) != null && formatSalaryRange(salary_min, salary_max, 'ETB'),
    filters.industry && translate(filters.industry),
    filters.company,
  ]
    .filter(Boolean)
    .join(' · ');
}
