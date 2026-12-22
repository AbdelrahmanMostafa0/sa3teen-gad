import TasksPage from "@/components/tasks/TasksPage";
import { Metadata } from "next";
import { pageMetadata } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({
  title: "المهام",
  description:
    "اكتب مهام يومك، قسّمها لخطوات صغيرة، ورتّبها بالسحب، واختار واحدة تركّز عليها مع مؤقت البومودورو.",
  path: "/tasks",
});
const page = () => {
  return <TasksPage />;
};

export default page;
