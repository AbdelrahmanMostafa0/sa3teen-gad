
import SettingsPage from "@/components/settings/SettingsPage";
import { Metadata } from "next";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "الإعدادات",
  description: "تخصيص إعدادات التطبيق. اضبط مؤقت البومودورو، أوقات الصلاة، والتذكيرات حسب احتياجاتك",
  path: "/settings",
  noIndex: true,
});
const page = () => {
  return <SettingsPage />;
};

export default page;
