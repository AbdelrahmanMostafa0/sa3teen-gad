import { Metadata } from "next";
import HomeScreen from "@/components/home/HomeScreen";
import JsonLd from "@/components/JsonLd";
import { pageMetadata, siteGraph } from "@/utils/seo";

export const metadata: Metadata = pageMetadata({ path: "/" });

export default function Home() {
  return (
    <>
      <JsonLd data={siteGraph()} />
      <HomeScreen />
    </>
  );
}
