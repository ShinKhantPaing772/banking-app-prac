import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Horizon — Practice Banking App",
  description:
    "An educational banking practice project built with Appwrite, Plaid, and Dwolla sandbox integrations.",
  icons: {
    icon: "/icons/logo.svg",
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
