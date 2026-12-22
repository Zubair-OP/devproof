import { displayNameSchema } from "@devproof/shared";
import { z } from "zod";

const email = z.email("Enter a valid email address.");
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  // Supabase uses bcrypt, which reads only the first 72 bytes.
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use a shorter password.");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.") });
export const signupSchema = z.object({
  displayName: displayNameSchema,
  email,
  password: newPassword,
});
export const forgotPasswordSchema = z.object({ email });
export const updatePasswordSchema = z.object({ password: newPassword });
