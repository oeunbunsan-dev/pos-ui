import type { Metadata } from "next";
import {
  Geist_Mono,
  Google_Sans,
  Inter,
  Kantumruy_Pro,
  Koulen,
  Moul,
} from "next/font/google";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalLoading } from "@/src/shared/components/customs/loading/global-loading";
import { AppSettingsProvider } from "@/src/shared/providers/app-settings-provider";
import "./globals.css";

const kantumruyPro = Kantumruy_Pro({
  variable: "--font-kantumruy-pro",
  subsets: ["khmer", "latin"],
  display: "swap",
});

const koulen = Koulen({
  variable: "--font-koulen",
  weight: "400",
  subsets: ["khmer", "latin"],
  display: "swap",
});

const moul = Moul({
  variable: "--font-moul",
  weight: "400",
  subsets: ["khmer", "latin"],
  display: "swap",
});

const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "POS Dashboard — Ekran",
  description: "Modern Point of Sale management dashboard",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="km"
      className={`${kantumruyPro.variable} ${koulen.variable} ${moul.variable} ${googleSans.variable} ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppSettingsProvider>
          <Toaster>
            <TooltipProvider>{children}</TooltipProvider>
          </Toaster>
          <GlobalLoading />
        </AppSettingsProvider>
      </body>
    </html>
  );
}
