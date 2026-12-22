import { Metadata } from "next";
import HomeScreen from "@/components/home/HomeScreen";
import { generateMetadata } from "@/utils/seo";

export const metadata: Metadata = generateMetadata({ path: "/" });

export default function Home() {
  return <HomeScreen />;
}
