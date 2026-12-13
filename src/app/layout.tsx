import type { Metadata, Viewport } from "next";
import { Cinzel, Manrope, Outfit } from "next/font/google";
import { MotionProvider } from "@/components/ui/motion-provider";
import { ToastProvider } from "@/components/ui/toast";
import { brand } from "@/config/brand";
import { env } from "@/lib/env";
import "./globals.css";

// V5 design (D91): Manrope for body text, Outfit for headings. Both are variable fonts, so no weight list is needed.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

// The navbar wordmark is set in Trajan Pro (a licensed Adobe font we do not ship). Cinzel is the free Trajan-style
// face that stands in when Trajan Pro is not installed on the visitor's device; see --font-trajan in globals.css.
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const DESCRIPTION = `${brand.name} is the complete career development and learning platform. Discover your path with ${brand.guideName}, your career guide, then learn the skills to get there.`;

export const metadata: Metadata = {
  // Share-preview image and link addresses must be absolute; this is the base they are resolved against (E2-S6).
  metadataBase: new URL(env.APP_URL),
  title: {
    default: `${brand.name} — Career discovery & learning`,
    template: `%s · ${brand.name}`,
  },
  description: DESCRIPTION,
  // The image comes from opengraph-image.tsx / twitter-image in each segment (the card in components/og).
  openGraph: { type: "website", siteName: brand.name, locale: "en_IN", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  // Matches the navy navbar, `brand-700` (theme colour must be a literal here).
  themeColor: "#103c6d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${manrope.variable} ${outfit.variable} ${cinzel.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <MotionProvider>
          <ToastProvider>{children}</ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
