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

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

const passwordsMatch = {
  message: "The passwords do not match",
  path: ["confirm_password"],
};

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
