import { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "تسجيل الدخول",
  description:
    "سجّل دخولك في ساعتين جد بالإيميل أو بحساب جوجل، وكمّل مهامك وجلسات التركيز من أي جهاز.",
  path: "/login",
});

export default function Page() {
  return <AuthForm kind="login" />;
}
