import type { Metadata, Viewport } from "next";
import { Anton, IBM_Plex_Sans_Arabic, Lalezar } from "next/font/google";
import { GoogleOAuthProvider } from "@react-oauth/google";
import AppEngine from "@/components/engine/AppEngine";
import Navbar from "@/components/navbar/Navbar";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import { ThemeProvider } from "@/components/theme-provider";
import Toaster from "@/components/Toaster";
import ReduxProvider from "@/providers/ReduxProvider";
import {
  generateMetadata as generateSEOMetadata,
  generateWebApplicationStructuredData,
} from "@/utils/seo";
import "./globals.css";

const heading = Lalezar({
  subsets: ["arabic", "latin"],
  weight: "400",
  variable: "--font-heading",
});
const timer = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-timer",
});
const body = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  ...generateSEOMetadata(),
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "ساعتين جد", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e63e2b" },
    { media: "(prefers-color-scheme: dark)", color: "#9f2718" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${heading.variable} ${timer.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col pb-16 lg:pb-0">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(generateWebApplicationStructuredData()),
          }}
        />
        <GoogleOAuthProvider
          clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!}
        >
          <ReduxProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
              themes={["light", "dark", "black"]}
            >
              <AppEngine />
              <Navbar />
              <div className="flex-1">{children}</div>
              <Toaster />
            </ThemeProvider>
          </ReduxProvider>
        </GoogleOAuthProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
