import type { Metadata } from "next";
import { Gaegu } from "next/font/google";
import "./globals.css";

const gaegu = Gaegu({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  display: "swap",
  variable: "--font-gaegu",
});

export const metadata: Metadata = {
  title: "올해의 12칸",
  description: "올해의 추억을 손그림 앨범 한 장으로",
  openGraph: {
    title: "올해의 12칸",
    description: "올해의 추억을 손그림 앨범 한 장으로",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`h-full ${gaegu.variable}`}>
      <body className="min-h-full">
        <div className="app-container">{children}</div>
      </body>
    </html>
  );
}
