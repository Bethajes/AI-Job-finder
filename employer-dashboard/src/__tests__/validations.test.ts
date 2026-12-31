import { describe, expect, it } from 'vitest';
import {
  companyProfileSchema,
  jobSchema,
  registerSchema,
  splitLines,
  splitTags,
  type JobFormValues,
} from '@/lib/validations';

const job: JobFormValues = {
  company_id: 'c1',
  title: 'Accountant',
  description: 'Keep the books of a growing company.',
  requirements: 'BA in Accounting, or similar\n\nExcel',
  responsibilities: '',
  questions: 'When can you start?\n\n Can you drive, and in which cities? ',
  employment_type: 'full-time',
  experience_level: 'entry',
  education_level: '',
  work_arrangement: 'on-site',
  vacancies: '2',
  location: 'Adama',
  region: '',
  salary_min: '15000',
  salary_max: '',
  currency: 'ETB',
  application_deadline: '',
  industry: '',
  category: '',
  tags: 'Excel, Excel, Tax',
};
const problems = (changes: Partial<JobFormValues>) =>
  jobSchema.safeParse({ ...job, ...changes }).error?.issues.map((issue) => issue.path[0]) ?? [];

describe('posting a job', () => {
  it('turns the form into what the API expects', () => {
    expect(jobSchema.parse(job)).toMatchObject({
      requirements: ['BA in Accounting, or similar', 'Excel'],
      questions: ['When can you start?', 'Can you drive, and in which cities?'],
      tags: ['Excel', 'Tax'],
      vacancies: 2,
      salary_min: 15000,
      salary_max: null,
      education_level: null,
      application_deadline: null,
    });
  });

  it('explains what is wrong', () => {
    expect(problems({ salary_max: '9000' })).toEqual(['salary_max']);
    expect(problems({ salary_min: '15,000' })).toContain('salary_min');
    expect(problems({ location: '' })).toEqual(['location']);
    expect(problems({ location: '', work_arrangement: 'remote' })).toEqual([]);
    expect(problems({ application_deadline: '2020-01-01' })).toEqual(['application_deadline']);
    expect(problems({ questions: '1?\n2?\n3?\n4?\n5?\n6?' })).toEqual(['questions']);
    expect(problems({ questions: 'x'.repeat(201) })).toEqual(['questions']);
    expect(problems({ vacancies: '0' })).toEqual(['vacancies']);
  });
});

it('splits lines and tags differently', () => {
  expect(splitLines('a, b\r\n c ')).toEqual(['a, b', 'c']);
  expect(splitTags('a, b\nc, a')).toEqual(['a', 'b', 'c']);
});

it('refuses passwords that the API cannot store', () => {
  const account = { first_name: 'S', last_name: 'T', email: 's@example.com' };
  const accepts = (password: string) => registerSchema.safeParse({ ...account, password }).success;
  expect(accepts('long-enough')).toBe(true);
  expect(accepts('short')).toBe(false);
  expect(accepts('ሰ'.repeat(25))).toBe(false);
});

it('accepts only web addresses as a website', () => {
  const accepts = (website: string) =>
    companyProfileSchema.safeParse({ name: 'Abay', website }).success;
  expect(accepts('abay.et')).toBe(true);
  expect(accepts('https://abay.et/about')).toBe(true);
  expect(accepts('')).toBe(true);
  expect(accepts('javascript:alert(1)')).toBe(false);
});
