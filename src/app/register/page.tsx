import { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "حساب جديد",
  description:
    "اعمل حساب مجاني في ساعتين جد عشان مهامك وجلسات التركيز وإعداداتك تفضل محفوظة معاك على أي جهاز.",
  path: "/register",
});

export default function Page() {
  return <AuthForm kind="register" />;
}
