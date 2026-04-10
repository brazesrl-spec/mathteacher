import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dérivées — Tuteur interactif",
  description: "Apprends à dériver des fonctions étape par étape",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="bg-white text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
