import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { AppChrome } from "@/components/AppChrome";
import "./globals.css";

const brod = Source_Sans_3({ variable: "--font-brod", subsets: ["latin"] });
const rubrik = Source_Serif_4({ variable: "--font-rubrik", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Styrelse-Navet — Underhållsplan och upphandling för styrelser",
  description:
    "Prova gratis i 30 dagar. Underhållsplan, upphandling av stora och små entreprenader, dokument och beslutsstöd — samlat för BRF-styrelser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sv">
      <body className={`${brod.variable} ${rubrik.variable} antialiased`}>
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
