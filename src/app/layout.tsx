import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.invisiblealigner.com.br"),
  title: {
    default: "Invisible Aligner — Prévia Ortodôntica",
    template: "%s · Invisible Aligner",
  },
  description: "Performance para sorrir. Prévias ortodônticas geradas com IA.",
  applicationName: "Invisible Aligner",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "Invisible Aligner",
    title: "Invisible Aligner — Prévia Ortodôntica",
    description: "Performance para sorrir. Prévias ortodônticas geradas com IA.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Invisible Aligner — Prévia Ortodôntica",
    description: "Performance para sorrir. Prévias ortodônticas geradas com IA.",
  },
  // Private B2B tool behind login — keep it out of search engines.
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-black text-white antialiased">
        {children}
      </body>
    </html>
  );
}
