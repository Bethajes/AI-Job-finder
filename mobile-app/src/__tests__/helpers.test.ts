import { AxiosError, AxiosHeaders } from 'axios';

import { cleanFilters } from '../components/jobs/JobFiltersModal';
import { withEntry } from '../components/profile/EntryScreen';
import { imageUrl } from '../config';
import { addSkills } from '../screens/profile/SkillsScreen';
import { validateResumeFile } from '../services/fileUpload';
import { describeSearch, isSameSearch, toSavedSearch } from '../utils/searches';
import { extractErrorMessage } from '../utils/errors';
import { formatMonth, formatSalaryRange, fullPlaceOf } from '../utils/format';

function failure(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', undefined, config, null, {
    status,
    data,
    statusText: '',
    headers: {},
    config,
  });
}

it('writes salaries as people read them', () => {
  expect(formatSalaryRange(15000, 20000, 'ETB')).toBe('ETB 15,000 to 20,000');
  expect(formatSalaryRange(15000, null, 'ETB')).toBe('From ETB 15,000');
  expect(formatSalaryRange(null, 20000, 'ETB')).toBe('Up to ETB 20,000');
  expect(formatSalaryRange(null, null, 'ETB')).toBe('Negotiable');
});

test('the place of a job', () => {
  const place = (location: string | null, region: string | null, is_remote = false) =>
    fullPlaceOf({ location, region, is_remote });
  expect(place('Adama', 'Oromia')).toBe('Adama, Oromia');
  expect(place('Addis Ababa', 'Addis Ababa')).toBe('Addis Ababa');
  expect(place(null, null)).toBe('Ethiopia');
  expect(place('Adama', 'Oromia', true)).toBe('Remote');
});

it('writes months', () => {
  expect(formatMonth('2024-03')).toBe('Mar 2024');
});

it('shows what the API says, and never technical text', () => {
  expect(extractErrorMessage(failure(409, { detail: 'You already applied' }))).toBe(
    'You already applied',
  );
  expect(
    extractErrorMessage(failure(422, { detail: [{ msg: 'Value error, Enter a valid phone' }] })),
  ).toBe('Enter a valid phone');
  expect(extractErrorMessage(failure(500, '<html>'), 'Try later')).toBe('Try later');
  expect(extractErrorMessage(new AxiosError('Network Error'))).toMatch(/connection/);
});

it('leaves empty filters out', () => {
  expect(
    cleanFilters({ q: '', employment_type: [], location: 'Adama', salary_min: undefined }),
  ).toEqual({ location: 'Adama' });
});

it('adds skills without repeating them', () => {
  expect(addSkills(['Excel'], 'excel, Bookkeeping, , bookkeeping')).toEqual([
    'Excel',
    'Bookkeeping',
  ]);
  expect(addSkills([], Array.from({ length: 60 }, (_, i) => `s${i}`).join(','))).toHaveLength(50);
});

it('adds, replaces and removes entries of the profile', () => {
  expect(withEntry(['a', 'b'], undefined, 'c')).toEqual(['a', 'b', 'c']);
  expect(withEntry(['a', 'b'], 0, 'c')).toEqual(['c', 'b']);
  expect(withEntry(['a', 'b'], 1)).toEqual(['a']);
});

it('checks a CV before sending it', () => {
  const file = { uri: 'file:///cv.pdf', name: 'cv.pdf', size: 1000, mimeType: 'application/pdf' };
  expect(validateResumeFile(file)).toBeNull();
  expect(validateResumeFile({ ...file, size: 6 * 1024 * 1024 })).toMatch(/too large/);
  expect(validateResumeFile({ ...file, size: 0 })).toMatch(/empty/);
  expect(validateResumeFile({ ...file, name: 'cv.exe', mimeType: 'text/plain' })).toMatch(/PDF/);
});

it('finds images that the API keeps itself', () => {
  expect(imageUrl('/api/v1/files/images/photos/a.webp')).toBe(
    'http://localhost:8000/api/v1/files/images/photos/a.webp',
  );
  expect(imageUrl('https://res.cloudinary.com/x.webp')).toBe('https://res.cloudinary.com/x.webp');
});

it('keeps the part of a search that fits future jobs', () => {
  expect(toSavedSearch({ sort_by: 'posted_date', days_ago: 7, q: '' })).toBeNull();
  const kept = toSavedSearch({ days_ago: 7, employment_type: ['part-time', 'contract'], q: 'cook' })!;
  expect(kept).toEqual({ q: 'cook', employment_type: ['contract', 'part-time'] });
  // The API sends the fields in its own order.
  expect(isSameSearch(kept, { q: 'cook', employment_type: ['contract', 'part-time'] })).toBe(true);
  expect(isSameSearch(kept, { q: 'cook' })).toBe(false);
});

it('describes a search in words', () => {
  expect(
    describeSearch({ q: 'driver', location: 'Adama', employment_type: ['full-time'], salary_min: 9000 }),
  ).toBe('“driver” · Adama · Full time · From ETB 9,000');
});
