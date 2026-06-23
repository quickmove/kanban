import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "看板管理系统",
  description: "一个简单的看板管理应用，支持 Markdown 编辑",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
