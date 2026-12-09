import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/nunito-sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ConnectionBanner } from "@/components/shared/connection-banner";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000");
const description =
  "Consulte o cardápio da Lanchonete Benedito, faça seu pedido e acompanhe pelo site.";
const socialTitle = "Lanchonete Benedito | Cardápio e pedidos";
const socialImage = "/opengraph-image";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Lanchonete Benedito", template: "%s | Lanchonete Benedito" },
  description,
  applicationName: "Lanchonete Benedito",
  keywords: ["Lanchonete Benedito", "cardápio online", "pedidos"],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Lanchonete Benedito",
    title: socialTitle,
    description,
    images: [
      {
        url: socialImage,
        width: 1200,
        height: 630,
        alt: "Cardápio online da Lanchonete Benedito",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: socialTitle,
    description,
    images: [socialImage],
  },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Lanchonete Benedito" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#a9342b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
        <Providers>
          <ConnectionBanner />
          {children}
        </Providers>
      </body>
    </html>
  );
}
