import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "올해의 12칸",
  description: "올해의 추억을 손그림 앨범 한 장으로",
  openGraph: {
    title: "올해의 12칸",
    description: "올해의 추억을 손그림 앨범 한 장으로",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full">
      <body className="min-h-full bg-background text-foreground">
        <div className="app-container">{children}</div>
      </body>
    </html>
  );
}
