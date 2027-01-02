import type { Metadata } from "next";
import { Geist_Mono, Inter, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-noto-sans-bengali",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "কুইজ পোর্টাল — অনলাইন MCQ পরীক্ষা ও লিডারবোর্ড",
  description:
    "শ্রেণি ও বিষয়ভিত্তিক অনলাইন MCQ কুইজ পরীক্ষা, প্রস্তুতি নোট, লাইভ লিডারবোর্ড এবং সহজ অ্যাডমিন ম্যানেজমেন্ট পোর্টাল।",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${inter.variable} ${notoSansBengali.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
