import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JEE Question Intelligence",
  description: "A personal question bank and examination workspace for JEE preparation.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
