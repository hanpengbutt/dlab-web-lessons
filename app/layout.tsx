import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "D·LAB 웹 수업", template: "%s | D·LAB 웹 수업" },
  description: "AI와 함께 가족이 쓰는 웹 서비스를 만드는 수업 교안",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" as="style" crossOrigin="anonymous" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
