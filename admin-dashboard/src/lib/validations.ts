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

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

const passwordsMatch = {
  ...say("The passwords do not match"),
  path: ["confirm_password"],
};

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
