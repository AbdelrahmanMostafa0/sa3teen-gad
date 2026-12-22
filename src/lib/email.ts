import { SITE_CONFIG } from "@/utils/seo";

const { RESEND_API_KEY, EMAIL_FROM } = process.env;

export const canSendEmail = () =>
  process.env.NODE_ENV !== "production" || !!(RESEND_API_KEY && EMAIL_FROM);

interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends through Resend. Without a key, development prints the email instead. */
export const sendEmail = async (email: Email) => {
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not set up");
    console.log(`Email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: EMAIL_FROM, ...email }),
  });
  if (!response.ok) {
    throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
  }
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const resetEmail = (name: string, link: string, minutes: number) => {
  const hello = `أهلاً يا ${name}`;
  const intro = "طلبت تغيّر الباسورد بتاعك في ساعتين جد. اختار واحد جديد من هنا:";
  const note = `اللينك شغال ${minutes} دقيقة ولمرة واحدة بس. لو مش إنت اللي طلبت، سيب الإيميل ده والباسورد هيفضل زي ما هو.`;
  return {
    subject: "غيّر الباسورد بتاعك في ساعتين جد",
    text: `${hello}\n\n${intro}\n${link}\n\n${note}`,
    html: `<!doctype html>
<html lang="ar" dir="rtl">
<body style="margin:0;background:#f4efe7;font-family:Tahoma,Arial,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;border:1px solid #141414">
<tr><td style="background:#f58fb0;border-bottom:1px solid #141414;padding:24px 28px">
<img src="${SITE_CONFIG.url}/icons/icon-192x192.png" width="56" height="56" alt="" style="display:block;border-radius:12px">
<p style="margin:14px 0 0;font-size:28px;font-weight:bold">نسيت الباسورد؟</p>
</td></tr>
<tr><td style="padding:28px;font-size:16px;line-height:1.8">
<p style="margin:0 0 12px;font-weight:bold">${escapeHtml(hello)}</p>
<p style="margin:0 0 24px">${intro}</p>
<a href="${escapeHtml(link)}" style="display:inline-block;background:#141414;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 32px;border-radius:999px">باسورد جديد</a>
<p style="margin:28px 0 0;font-size:14px;color:#5c574f">${note}</p>
</td></tr></table>
</td></tr></table>
</body></html>`,
  };
};
