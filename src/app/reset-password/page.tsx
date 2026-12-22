import { Metadata } from "next";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({
  title: "ساعتين جد - باسورد جديد",
  path: "/reset-password",
  noIndex: true,
});

export default function Page() {
  return <ResetPasswordForm />;
}
