import { z } from "zod";

const email = z.string().trim().min(1, "Email is required").email("Enter a valid email");
const name = (label: string) =>
  z.string().trim().min(1, `${label} is required`).max(100, `${label} is too long`);

/** bcrypt, which the API uses, reads at most 72 bytes. */
export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((v) => new TextEncoder().encode(v).length <= 72, "Password is too long");

/** Loose check for quick feedback. The API normalises and has the final say. */
export const phone = z
  .string()
  .trim()
  .regex(/^(\+?[\d\s()-]{9,20})?$/, "Enter a valid phone number, e.g. 0911 234 567")
  .optional();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  first_name: name("First name"),
  last_name: name("Last name"),
  email,
  phone,
  password: newPassword,
});
export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

const passwordsMatch = {
  message: "The passwords do not match",
  path: ["confirm_password"],
};

export const resetPasswordSchema = z
  .object({ new_password: newPassword, confirm_password: z.string() })
  .refine((v) => v.new_password === v.confirm_password, passwordsMatch);
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: newPassword,
    confirm_password: z.string(),
  })
  .refine((v) => v.new_password === v.confirm_password, passwordsMatch);
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const accountSchema = z.object({
  first_name: name("First name"),
  last_name: name("Last name"),
  phone,
});
export type AccountFormValues = z.infer<typeof accountSchema>;

const employmentTypes = [
  "full-time",
  "part-time",
  "contract",
  "internship",
  "remote",
] as const;

const experienceLevels = ["entry", "mid", "senior", "lead"] as const;

export const jobSchema = z
  .object({
    title: z
      .string()
      .min(3, "Title must be at least 3 characters")
      .max(200, "Title must be at most 200 characters"),
    description: z.string().min(10, "Description must be at least 10 characters"),
    requirements: z.string().optional().default(""),
    responsibilities: z.string().optional().default(""),
    employment_type: z.enum(employmentTypes),
    experience_level: z.enum(experienceLevels),
    salary_min: z
      .union([z.coerce.number().min(0, "Must be positive"), z.literal("")])
      .optional()
      .transform((v) => (v === "" || v === undefined ? undefined : v)),
    salary_max: z
      .union([z.coerce.number().min(0, "Must be positive"), z.literal("")])
      .optional()
      .transform((v) => (v === "" || v === undefined ? undefined : v)),
    currency: z.string().length(3, "Use a 3-letter code e.g. ETB"),
    location: z.string().max(255).optional().or(z.literal("")),
    is_remote: z.boolean(),
    application_deadline: z
      .string()
      .optional()
      .or(z.literal(""))
      .refine(
        (v) =>
          !v ||
          new Date(v).getTime() > Date.now() ||
          Number.isNaN(new Date(v).getTime()),
        "Deadline must be in the future"
      ),
    category: z.string().max(100).optional().or(z.literal("")),
    tags: z.string().optional().default(""),
  })
  .refine(
    (data) =>
      data.salary_min === undefined ||
      data.salary_max === undefined ||
      data.salary_min <= data.salary_max,
    {
      message: "Minimum salary must be less than or equal to maximum salary",
      path: ["salary_max"],
    }
  );

export type JobFormValues = z.input<typeof jobSchema>;
export type JobFormOutput = z.output<typeof jobSchema>;

/** Convert newline/comma separated textarea input to string arrays for the API. */
export function splitLines(value?: string): string[] {
  if (!value) return [];
  return value
    .split(/\r?\n|,(?![^(]*\))/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"] as const;

const optionalText = (max: number) =>
  z.string().trim().max(max, `Use at most ${max} characters`).optional();

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, "Company name is required").max(255),
  description: optionalText(5000),
  industry: optionalText(100),
  company_size: z.string().optional(),
  website: z
    .string()
    .trim()
    .regex(/^$|^(https?:\/\/)?[^\s/:]+\.[^\s]+$/i, "Enter a web address, e.g. company.et")
    .optional(),
  city: optionalText(100),
  country: optionalText(100),
  address: optionalText(255),
});
export type CompanyProfileFormValues = z.infer<typeof companyProfileSchema>;

export const verificationSchema = z.object({
  registration_number: z.string().trim().min(3, "Enter your registration number").max(100),
  note: optionalText(1000),
});
export type VerificationFormValues = z.infer<typeof verificationSchema>;
