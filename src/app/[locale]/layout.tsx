import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { UpButton } from "@/components/up-button";
import { ThemeProvider } from "@/components/theme-provider";
import { CLIENT_NAMESPACES } from "@/i18n/client-namespaces";
import { directionOf, routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/env.public";
import "../globals.css";

// Only the student font is preloaded (student pages are the performance target, SPEC); the
// staff and Arabic fonts still load as soon as a page uses them.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  // Two weights only (medium/semibold map to them): fewer, smaller downloads for Arabic pages.
  weight: ["400", "700"],
  variable: "--font-plex-arabic",
});
const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Meta" });
  const other = locale === "ar" ? "en" : "ar";
  return {
    metadataBase: new URL(publicEnv().NEXT_PUBLIC_APP_URL),
    title: t("title"),
    description: t("description"),
    // The picture, title and text shown when the link is shared (WhatsApp, X, email…).
    openGraph: {
      type: "website",
      siteName: "Zero-2-Hero English",
      title: t("title"),
      description: t("description"),
      locale: locale === "ar" ? "ar_SA" : "en_US",
      alternateLocale: other === "ar" ? "ar_SA" : "en_US",
      images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: t("title") }],
    },
    twitter: { card: "summary_large_image", images: ["/brand/og.jpg"] },
    applicationName: "Zero-2-Hero English",
    // Lets iPhones and iPads open the installed app full-screen, without the browser's bars.
    appleWebApp: { capable: true, title: "Zero-2-Hero", statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = { themeColor: "#0e223d" };

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // Per-request CSP nonce from src/proxy.ts (this also keeps every page dynamically rendered,
  // which a nonce-based CSP needs).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const all = await getMessages();
  const messages = Object.fromEntries(CLIENT_NAMESPACES.map((ns) => [ns, all[ns]]));

  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      className={`${inter.variable} ${plexArabic.variable} ${atkinson.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider nonce={nonce}>
            {children}
            <UpButton />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
