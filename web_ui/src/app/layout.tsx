// Sets up the root document: theme, fonts, global styles, metadata, the connection banner, toasts and the tooltip provider.
import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";

import { ConnectionBanner } from "@/components/ConnectionBanner";
import { Toaster } from "@/components/Toaster";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { locale, t } from "@/lib/i18n";
import { THEME_BOOT_SCRIPT } from "@/stores/theme-store";

import "./globals.css";

const TOOLTIP_DELAY_MS = 200;

const uiFont = Be_Vietnam_Pro({
  variable: "--font-ui",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const codeFont = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin", "vietnamese"],
});

export const metadata: Metadata = {
  title: {
    default: t.common.appTitle,
    template: `%s · ${t.common.appTitle}`,
  },
  description: t.common.appDescription,
  // Lets supporting browsers scale rem-based text with the OS font size; others keep the 16px default.
  other: { "text-scale": "scale" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme before hydration, so the attribute legitimately differs from the server HTML.
    <html lang={locale} className={`${uiFont.variable} ${codeFont.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <ConnectionBanner />
        <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>{children}</TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
