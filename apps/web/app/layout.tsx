import type { Metadata } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import { Providers } from "@/components/providers";
import { publicEnv } from "@/lib/env";
import { SITE_NAME } from "@/lib/page-metadata";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
});
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  // Turns paths such as "/posts/my-post" into full addresses in the head of the page.
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "Coding tutorials with code you can run in the post, tested every night.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class before React starts, so the class can differ here.
    <html
      lang="en"
      className={`${bricolage.variable} ${sourceSerif.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 bg-foreground font-heading text-background focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
