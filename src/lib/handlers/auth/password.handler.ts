import { after, NextRequest, NextResponse } from "next/server";
import connect from "@/lib/db";
import { canSendEmail, resetEmail, sendEmail } from "@/lib/email";
import { cancelReset, createReset, RESET_MINUTES, spendReset } from "@/lib/passwordReset";
import { startSession } from "@/lib/session";
import { forgotSchema, resetSchema } from "@/lib/validators/auth/credentials.validator";
import { SITE_CONFIG } from "@/utils/seo";

const answer = (status: number, message: string, errors?: object) =>
  NextResponse.json({ success: status < 400, message, errors }, { status });

const oops = (error: unknown) => {
  console.error("Password reset error:", error);
  return answer(500, "حصلت مشكلة عندنا. جرّب تاني كمان شوية");
};

/** In production never built from the request, whose host can be faked. */
const siteUrl = (req: NextRequest) =>
  process.env.NODE_ENV === "production" ? SITE_CONFIG.url : req.nextUrl.origin;

export const forgotPasswordHandler = async (req: NextRequest) => {
  try {
    const checked = forgotSchema.safeParse(await req.json().catch(() => null));
    if (!checked.success) {
      return answer(400, "البيانات مش مظبوطة", checked.error.flatten().fieldErrors);
    }
    if (!canSendEmail()) return answer(503, "الإيميلات مش شغالة دلوقتي. جرّب تاني بعدين");
    const { email } = checked.data;
    await connect();

    // The same answer at the same speed whether or not the account exists.
    after(async () => {
      try {
        const reset = await createReset(email);
        if (!reset) return;
        // After the #, so the token never reaches server logs or other sites.
        const link = `${siteUrl(req)}/reset-password#${reset.token}`;
        try {
          await sendEmail({ to: email, ...resetEmail(reset.name, link, RESET_MINUTES) });
        } catch (error) {
          await cancelReset(reset.userId);
          throw error;
        }
      } catch (error) {
        console.error("Reset email failed:", error);
      }
    });
    return answer(200, "لو الإيميل ده متسجل عندنا، هيوصلك لينك");
  } catch (error) {
    return oops(error);
  }
};

export const resetPasswordHandler = async (req: NextRequest) => {
  try {
    const checked = resetSchema.safeParse(await req.json().catch(() => null));
    if (!checked.success) {
      return answer(400, "البيانات مش مظبوطة", checked.error.flatten().fieldErrors);
    }
    await connect();
    const user = await spendReset(checked.data.token, checked.data.password);
    if (!user) return answer(400, "اللينك ده خلص أو اتستخدم قبل كده. اطلب واحد جديد");
    return startSession(req, answer(200, "الباسورد اتغيّر"), user);
  } catch (error) {
    return oops(error);
  }
};
