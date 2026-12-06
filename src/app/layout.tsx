import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Marcellus } from "next/font/google";
import "./globals.css";
import { site } from "@/config/site";
import JsonLd from "@/components/JsonLd";
import { siteGraph } from "@/lib/seo";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
// Only the headline face is preloaded; the others load right after with metric-matched fallbacks (no layout shift).
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", display: "swap", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Private Pool Villa in Gampaha, Sri Lanka`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_GB",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Jay Ville Grove — the villa and its private pool among coconut palms in Gampaha, Sri Lanka" }],
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, email: false, address: false },
  category: "travel",
  creator: site.name,
  publisher: site.name,
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  verification: {
    ...(site.seo.googleVerification ? { google: site.seo.googleVerification } : {}),
    ...(site.seo.bingVerification ? { other: { "msvalidate.01": site.seo.bingVerification } } : {}),
  },
  alternates: { types: { "text/plain": "/llms.txt" } },
};

export const viewport: Viewport = {
  themeColor: "#edead7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Adds `motion-ok` before first paint when the visitor allows motion, so reveal states never flash. */
const motionFlag = `try{if(window.matchMedia('(prefers-reduced-motion: no-preference)').matches){document.documentElement.classList.add('motion-ok')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${cormorant.variable} ${marcellus.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionFlag }} />
      </head>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-palm focus:px-4 focus:py-3 focus:text-ivory"
        >
          Skip to content
        </a>
        {children}
        <JsonLd data={siteGraph()} />
      </body>
    </html>
  );
}
