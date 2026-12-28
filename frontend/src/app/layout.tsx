import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { PageAnalytics } from "@/components/page-analytics";
import { MotionProvider } from "@/components/ui/motion";
import { Toaster } from "@/components/ui/toaster";
import { BUSINESS } from "@/lib/business";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(BUSINESS.website),
  title: "AddaPass – Digital Loyalty Card",
  description: "Digital loyalty card for your business, Give your customers a digital stamp card. They scan a QR at your counter, collect visits and get a free item. For cafes, momo, tea and snack shops.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // Next.js jumps without smooth scroll when it changes page, and only then (globals.css).
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <MotionProvider>{children}</MotionProvider>
        <Toaster />
        <Suspense fallback={null}>
          <PageAnalytics />
        </Suspense>
      </body>
    </html>
  );
}


