import { expect, it } from 'vitest';
import { describeCompany, describeJob, jobPostingJson } from '@/lib/publicJob';
import type { Job } from '@/types';

const job = {
  title: 'Accountant',
  description: 'Keep the books.\n</script><script>alert(1)</script>',
  responsibilities: [],
  requirements: ['Excel & Peachtree'],
  employment_type: 'full-time',
  salary_min: 15000,
  salary_max: 20000,
  currency: 'ETB',
  location: 'Adama',
  is_remote: false,
  is_open: true,
  company: { name: 'Abay', logo_url: null },
} as unknown as Job;

it('describes a link in one line', () => {
  const { title, description } = describeJob({ ...job, description: 'Keep\nthe books. '.repeat(30) });
  expect(title).toBe('Accountant, Abay');
  expect(description).toMatch(/^Adama · 15,000 to 20,000 ETB · Keep the books\./);
  expect(description!.length).toBeLessThanOrEqual(200);
  expect(describeJob({ ...job, salary_min: null, salary_max: null }).description).toMatch(
    /^Adama · Keep/
  );
});

it('gives search engines data that cannot break out of the page', () => {
  const json = jobPostingJson(job);
  expect(json).not.toContain('<');
  const data = JSON.parse(json);
  expect(data.description).toContain('&lt;script&gt;');
  expect(data.description).toContain('<p>Excel &amp; Peachtree</p>');
  expect(data.employmentType).toBe('FULL_TIME');
  expect(data.baseSalary.value).toEqual({
    '@type': 'QuantitativeValue',
    minValue: 15000,
    maxValue: 20000,
    unitText: 'MONTH',
  });
});

it('describes a company by its jobs', () => {
  const company = { id: '1', name: 'Abay', slug: 'abay', is_verified: true, city: 'Adama' };
  expect(describeCompany({ ...company, open_jobs: 1 }).description).toBe('1 open job · Adama');
  expect(describeCompany({ ...company, open_jobs: 2, description: 'We\nsell books.' })).toMatchObject({
    title: 'Abay',
    description: '2 open jobs · Adama · We sell books.',
  });
});
