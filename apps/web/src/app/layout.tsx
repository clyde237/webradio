import type { Metadata, Viewport } from "next";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "./globals.css";
import { AuthProvider } from "@/context/auth-context";
import { PlayerProvider } from "@/context/player-context";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PersistentPlayer } from "@/components/persistent-player";
import { SwRegister } from "@/components/sw-register";

export const metadata: Metadata = {
  title: "eco-live — La webradio qui vous connecte",
  description:
    "eco-live est une plateforme de radio numérique moderne : écoutez le direct, échangez avec vos animateurs et retrouvez toutes les émissions en replay.",
};

export const viewport: Viewport = {
  themeColor: "#F11717",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <head>
        <meta name="color-scheme" content="light" />
      </head>
      <body>
        <AuthProvider>
          <PlayerProvider>
            <SwRegister />
            <div className="app-shell">
              <a href="#main-heading" className="skip-link visually-hidden">
                Aller au contenu principal
              </a>
              <SiteHeader />
              <main id="main-content" className="container">
                {children}
              </main>
              <SiteFooter />
              <PersistentPlayer />
            </div>
          </PlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
