import { Metadata } from "next";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "باسورد جديد",
  path: "/reset-password",
  noIndex: true,
});

export default function Page() {
  return <ResetPasswordForm />;
}
