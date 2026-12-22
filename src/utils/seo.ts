import type { Metadata } from "next";

export const SITE_CONFIG = {
  name: "ساعتين جد",
  nameEn: "Sa3teen Gad",
  title: "ساعتين جد | مؤقت بومودورو ومهام ومواقيت الصلاة",
  description:
    "مؤقت بومودورو بالعربي مع قايمة مهام ومواقيت الصلاة وتذكير بشرب المية. مجاني، وتقدر تبدأ من غير حساب. ساعتين شاي وكوباية جد وكله هيبقى تمام.",
  url: "https://sa3teengad.site",
} as const;

interface PageOptions {
  /** Without the site's name, which the layout adds. Leave out for the home page. */
  title?: string;
  description?: string;
  path: string;
  noIndex?: boolean;
}

/**
 * All of a page's own metadata. Next.js replaces `openGraph` as a whole instead
 * of merging it, so every page has to get the complete object from here.
 */
export const pageMetadata = ({
  title,
  description = SITE_CONFIG.description,
  path,
  noIndex,
}: PageOptions): Metadata => ({
  ...(title && { title }),
  description,
  alternates: { canonical: path },
  openGraph: {
    type: "website",
    siteName: SITE_CONFIG.name,
    locale: "ar_EG",
    url: path,
    title: title ? `${title} | ${SITE_CONFIG.name}` : SITE_CONFIG.title,
    description,
    // The X (Twitter) card uses this one too.
    images: [
      {
        url: "/banners/share.png",
        width: 1200,
        height: 630,
        alt: `${SITE_CONFIG.name}: قطة لابسة سماعة ومش عاجبها حاجة`,
      },
    ],
  },
  ...(noIndex && { robots: { index: false, follow: true } }),
});

/** Schema.org data for the home page: the site, the app and who made it. */
export const siteGraph = () => {
  const { name, nameEn, description, url } = SITE_CONFIG;
  const websiteId = `${url}/#website`;
  // The same id the owner's own website uses for them.
  const personId = "https://abdelrahmanmostafa.com/#person";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        name,
        alternateName: [nameEn, "sa3teengad.site"],
        url: `${url}/`,
        inLanguage: "ar",
        publisher: { "@id": personId },
      },
      {
        "@type": "WebApplication",
        "@id": `${url}/#app`,
        name,
        alternateName: nameEn,
        description,
        url: `${url}/`,
        image: `${url}/banners/share.png`,
        applicationCategory: "ProductivityApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        inLanguage: "ar",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        featureList: [
          "مؤقت بومودورو",
          "قايمة مهام",
          "مواقيت الصلاة وتذكير بيها",
          "تذكير بشرب المية",
        ],
        isPartOf: { "@id": websiteId },
        creator: { "@id": personId },
      },
      {
        "@type": "Person",
        "@id": personId,
        name: "Abdelrahman Mostafa",
        url: "https://abdelrahmanmostafa.com",
        sameAs: [
          "https://github.com/AbdelrahmanMostafa0",
          "https://www.instagram.com/abdelrahman.jsx",
        ],
      },
    ],
  };
};
