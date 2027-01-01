import { z } from 'zod';
import { t, Text } from '../i18n';

/** A message in the language of the moment when the form is checked. */
const say = (text: Text, values?: Record<string, number>) => ({ error: () => t(text, values) });

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

const email = z.string().trim().pipe(z.email(say('Enter a valid email address')));
const name = z.string().trim().min(1, say('Required')).max(100, say('Use at most {count} characters', { count: 100 }));
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, say('Use at least {count} characters', { count: PASSWORD_MIN_LENGTH }))
  .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, say('This password is too long'));

function byteLength(value: string): number {
  return encodeURIComponent(value).replace(/%../g, 'x').length;
}

/** The same forms as the API: 0911 23 45 67, +251911234567, or another country with +. */
const phone = z
  .string()
  .trim()
  .refine((value) => {
    const digits = value.replace(/[\s().-]/g, '');
    return (
      digits === '' ||
      /^(?:(?:\+|00)?251|0)?[1-579]\d{8}$/.test(digits) ||
      /^(?:\+|00)(?!251)[1-9]\d{7,14}$/.test(digits)
    );
  }, say('Enter a valid phone number, for example 0911234567'));

const optionalText = (max: number) =>
  z.string().trim().max(max, say('Use at most {count} characters', { count: max }));
const requiredText = z.string().trim().min(1, say('Required')).max(150, say('Use at most {count} characters', { count: 150 }));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, say('Enter your password')),
});

export const forgotPasswordSchema = z.object({ email });

export const registerSchema = z.object({
  first_name: name,
  last_name: name,
  email,
  phone,
  password: newPassword,
  role: z.enum(['job_seeker', 'employer']),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, say('Enter your current password')),
  new_password: newPassword,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, say('Enter your password')),
});

export const personalSchema = z.object({
  first_name: name,
  last_name: name,
  phone,
  title: optionalText(200),
  city: optionalText(100),
  experience_years: z
    .string()
    .trim()
    .regex(/^\d*$/, say('Enter a whole number'))
    .refine((value) => Number(value) <= 60, say('Enter at most 60')),
  bio: optionalText(2000),
});

export const educationSchema = z
  .object({
    institution: requiredText,
    degree: requiredText,
    field_of_study: optionalText(100),
    start_year: z.string(),
    end_year: z.string(),
  })
  .refine((value) => !value.start_year || !value.end_year || value.start_year <= value.end_year, {
    path: ['end_year'],
    ...say('The end year is before the start year'),
  });

export const experienceSchema = z
  .object({
    job_title: requiredText,
    company: requiredText,
    location: optionalText(100),
    start_month: z.string().min(1, say('Choose a month')),
    start_year: z.string().min(1, say('Choose a year')),
    is_current: z.boolean(),
    end_month: z.string(),
    end_year: z.string(),
    description: optionalText(2000),
  })
  .superRefine((value, context) => {
    const start = `${value.start_year}-${value.start_month}`;
    const problem = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message });

    if (value.start_month && value.start_year && start > thisMonth()) {
      problem('start_year', t('The start is in the future'));
    }
    if (value.is_current) return;
    if (!value.end_month) problem('end_month', t('Choose a month'));
    if (!value.end_year) problem('end_year', t('Choose a year'));
    if (value.end_month && value.end_year && `${value.end_year}-${value.end_month}` < start) {
      problem('end_year', t('The end is before the start'));
    }
  });

function thisMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type PersonalFormValues = z.infer<typeof personalSchema>;
export type EducationFormValues = z.infer<typeof educationSchema>;
export type ExperienceFormValues = z.infer<typeof experienceSchema>;
