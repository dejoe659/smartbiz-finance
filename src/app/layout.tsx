import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartBiz Finance",
  description: "Payment reconciliation and financial management for Nigerian SMEs",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-NG">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
