import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EZPZ",
  description: "EZPZ",
  icons: {
    icon: "/assets/ezpz-chop-ink.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
