import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "ikevege・with dock 進行ボード",
  title: "イケベジ・with dock｜進行ボード",
  description: "イケベジとwith dockの案件、タスク、進捗を4人で共有するダッシュボード。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
