import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/utils/seo";

/**
 * Only pages meant for search results. No `lastModified`: these are app screens
 * without a real date, and a made-up one teaches search engines to ignore it.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/tasks", "/register", "/login"].map((path) => ({
    url: `${SITE_CONFIG.url}${path}`,
  }));
}
