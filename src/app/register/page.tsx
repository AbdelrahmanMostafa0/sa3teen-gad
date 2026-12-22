import { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({
  title: "ساعتين جد - حساب جديد",
  path: "/register",
});

export default function Page() {
  return <AuthForm kind="register" />;
}
