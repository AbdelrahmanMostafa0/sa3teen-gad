import { Metadata } from "next";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({
  title: "ساعتين جد - نسيت الباسورد",
  path: "/forgot-password",
  noIndex: true,
});

export default function Page() {
  return <ForgotPasswordForm />;
}
