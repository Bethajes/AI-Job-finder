import { z } from "zod";
import { t, type Text } from "@/i18n";

/** A message in the language of the moment when the form is checked. */
const say = (text: Text, values?: Record<string, number>) => ({ error: () => t(text, values) });

const email = z.string().trim().min(1, say("Email is required")).email(say("Enter a valid email"));
const name = (label: Text) =>
  z.string().trim().min(1, say(label)).max(100, say("Use at most {count} characters", { count: 100 }));

/** bcrypt, which the API uses, reads at most 72 bytes. */
export const newPassword = z
  .string()
  .min(8, say("Use at least 8 characters"))
  .refine((v) => new TextEncoder().encode(v).length <= 72, say("Password is too long"));

/** Loose check for quick feedback. The API normalises and has the final say. */
export const phone = z
  .string()
  .trim()
  .regex(/^(\+?[\d\s()-]{9,20})?$/, say("Enter a valid phone number, e.g. 0911 234 567"))
  .optional();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, say("Password is required")),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  first_name: name("First name is required"),
  last_name: name("Last name is required"),
  email,
  phone,
  password: newPassword,
});
export type RegisterFormValues = z.infer<typeof registerSchema>;

export const invitationSchema = z.object({ email });
export type InvitationFormValues = z.infer<typeof invitationSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

const passwordsMatch = {
  ...say("The passwords do not match"),
  path: ["confirm_password"],
};

export const resetPasswordSchema = z
  .object({ new_password: newPassword, confirm_password: z.string() })
  .refine((v) => v.new_password === v.confirm_password, passwordsMatch);
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, say("Enter your current password")),
    new_password: newPassword,
    confirm_password: z.string(),
  })
  .refine((v) => v.new_password === v.confirm_password, passwordsMatch);
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const accountSchema = z.object({
  first_name: name("First name is required"),
  last_name: name("Last name is required"),
  phone,
});
export type AccountFormValues = z.infer<typeof accountSchema>;

const money = z
  .string()
  .trim()
  .regex(/^\d{0,12}$/, say("Use whole numbers without commas"))
  .transform((v) => (v ? Number(v) : null));

const optionalChoice = z.string().transform((v) => v || null);
const optionalLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max, say("Use at most {count} characters", { count: max }))
    .transform((v) => v || null);

/** Requirements and responsibilities: one per line, commas are part of the text. */
export function splitLines(value: string): string[] {
  return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

/** Skills and tags: separated by commas or lines. */
export function splitTags(value: string): string[] {
  return [...new Set(value.split(/[\r\n,]+/).map((item) => item.trim()).filter(Boolean))];
}

const listOf = (split: (value: string) => string[], max: number) =>
  z
    .string()
    .transform(split)
    .refine((items) => items.length <= max, say("Use at most {count}", { count: max }));

/** A date from a date picker, as the end of that day on this computer's clock. */
export function endOfDay(date: string): Date {
  return new Date(`${date}T23:59:59`);
}

export const jobSchema = z
  .object({
    company_id: z.string().min(1, say("Choose a company")),
    title: z.string().trim().min(3, say("Use at least 3 characters")).max(200),
    description: z
      .string()
      .trim()
      .min(10, say("Describe the job in at least 10 characters"))
      .max(20_000, say("The description is too long")),
    requirements: listOf(splitLines, 50),
    responsibilities: listOf(splitLines, 50),
    questions: listOf(splitLines, 5).refine(
      (items) => items.every((item) => item.length <= 200),
      say("Use at most {count} characters for each question", { count: 200 })
    ),
    employment_type: z.string().min(1),
    experience_level: z.string().min(1),
    education_level: optionalChoice,
    work_arrangement: z.string().min(1),
    vacancies: z
      .string()
      .trim()
      .regex(/^[1-9]\d{0,3}$/, say("Enter a number from 1 to 9999"))
      .transform(Number),
    location: optionalLine(255),
    region: optionalLine(100),
    salary_min: money,
    salary_max: money,
    currency: z.string().length(3),
    application_deadline: z
      .string()
      .refine((v) => !v || endOfDay(v).getTime() > Date.now(), say("Choose today or a later date"))
      .transform((v) => (v ? endOfDay(v).toISOString() : null)),
    industry: optionalLine(100),
    category: optionalLine(100),
    tags: listOf(splitTags, 30),
  })
  .refine(
    (job) => job.salary_min === null || job.salary_max === null || job.salary_min <= job.salary_max,
    { ...say("The highest salary is below the lowest"), path: ["salary_max"] }
  )
  .refine((job) => job.work_arrangement === "remote" || job.location, {
    ...say("Enter the city where the work is"),
    path: ["location"],
  });

export type JobFormValues = z.input<typeof jobSchema>;
export type JobFormOutput = z.output<typeof jobSchema>;

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"] as const;

const optionalText = (max: number) =>
  z.string().trim().max(max, say("Use at most {count} characters", { count: max })).optional();

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, say("Company name is required")).max(255),
  description: optionalText(5000),
  industry: optionalText(100),
  company_size: z.string().optional(),
  website: z
    .string()
    .trim()
    .regex(/^$|^(https?:\/\/)?[^\s/:]+\.[^\s]+$/i, say("Enter a web address, e.g. company.et"))
    .optional(),
  city: optionalText(100),
  country: optionalText(100),
  address: optionalText(255),
});
export type CompanyProfileFormValues = z.infer<typeof companyProfileSchema>;

export const verificationSchema = z.object({
  registration_number: z.string().trim().min(3, say("Enter your registration number")).max(100),
  note: optionalText(1000),
});
export type VerificationFormValues = z.infer<typeof verificationSchema>;
