import { expect, it } from 'vitest';
import { isFiltered, jobSearchPath, jobSearchRequest, readJobSearch } from '@/lib/jobSearch';

it('keeps the search in the address', () => {
  const { search, page } = readJobSearch({
    q: ' accountant ',
    location: 'አዳማ',
    employment_type: 'full-time',
    page: '3',
  });
  const path = jobSearchPath(search, page);
  const params = Object.fromEntries(new URLSearchParams(path.split('?')[1]));
  expect(params).toEqual({ q: 'accountant', location: 'አዳማ', employment_type: 'full-time', page: '3' });
  expect(readJobSearch(params)).toEqual({ search, page });
  expect(jobSearchRequest(search, 3)).toContain('q=accountant');
});

it('ignores what does not exist, instead of failing', () => {
  const { search, page } = readJobSearch({
    q: ['one', 'two'],
    employment_type: 'nonsense',
    work_arrangement: '"><script>',
    page: '-1',
    sort_by: 'secret',
  });
  expect(jobSearchPath(search, page)).toBe('/job?q=one');
  expect(jobSearchRequest(search, page)).toBe('/jobs/search?q=one&page=1&limit=20');
  expect(readJobSearch({ page: '99999' }).page).toBe(10_000);
  const empty = readJobSearch({}).search;
  expect(isFiltered(empty)).toBe(false);
  expect(jobSearchPath(empty)).toBe('/job');
});
