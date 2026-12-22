import { Metadata } from "next";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "نسيت الباسورد",
  path: "/forgot-password",
  noIndex: true,
});

export default function Page() {
  return <ForgotPasswordForm />;
}
