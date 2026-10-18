import RoutinesPage from "@/components/routines/RoutinesPage";
import { Metadata } from "next";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({
  title: "ساعتين جد - روتيني",
  description: "تذكيرات مخصصة طول يوم الشغل: شرب المياه، راحة العين، الحركة، والصلاة في وقتها",
  path: "/routines",
});

const page = () => {
  return <RoutinesPage />;
};

export default page;
