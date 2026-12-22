import z from "zod";

export const updateUserSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "الاسم يجب أن يكون حرفين على الأقل")
      .max(100, "الاسم طويل جداً")
      .trim()
      .optional(),

    profilePicture: z
      .string()
      .url("رابط الصورة غير صحيح")
      .optional()
      .nullable(),
  })
  .strict();
