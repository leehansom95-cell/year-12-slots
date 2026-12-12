import type { Metadata } from "next";
import { Gaegu, Instrument_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const gaegu = Gaegu({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  display: "swap",
  variable: "--font-gaegu",
});

// 미니멀 시안용 라틴 글꼴 (한글은 기기 기본 글꼴로)
const instrument = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-ui",
});

// 에디토리얼 시안용 세리프 (영문 제목·달 이름)
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-serif",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://year12.vercel.app"),
  title: "올해의 12칸",
  description: "올해의 추억을 손그림 앨범으로",
  icons: {
    icon: [
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: { url: "/brand/favicon-180.png", sizes: "180x180" },
  },
  openGraph: {
    title: "올해의 12칸",
    description: "올해의 추억을 손그림 앨범으로",
    type: "website",
    images: [{ url: "/brand/og.png", width: 1200, height: 630 }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`h-full ${gaegu.variable} ${instrument.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-full">
        <div className="app-container">{children}</div>
      </body>
    </html>
  );
}
