import { z } from "zod";

/** Used by the form before sending and by the API on arrival. */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "اكتب الإيميل")
  .email("الإيميل ده مش مظبوط");

const password = z
  .string()
  .min(1, "اكتب الباسورد")
  .min(6, "الباسورد لازم يكون 6 حروف على الأقل");

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({ token: z.string().max(200), password });

export const loginSchema = z.object({ email, password });

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "اكتب اسمك")
    .min(2, "الاسم لازم يكون حرفين على الأقل")
    .max(100, "الاسم طويل جداً"),
  email,
  password,
});
