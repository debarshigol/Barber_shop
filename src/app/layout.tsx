import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Blade & Crown — Barber Booking",
  description: "Book barber appointments with instant QR tickets.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#F6F6F7",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F6F6F7] text-[#141416] antialiased selection:bg-[#FF7426]/20 selection:text-[#141416]">
        {children}
      </body>
    </html>
  );
}
