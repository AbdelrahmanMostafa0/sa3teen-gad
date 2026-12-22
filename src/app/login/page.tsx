import { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({
  title: "ساعتين جد - تسجيل الدخول",
  path: "/login",
});

export default function Page() {
  return <AuthForm kind="login" />;
}
