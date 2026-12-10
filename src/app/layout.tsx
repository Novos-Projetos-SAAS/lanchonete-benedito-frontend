import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/nunito-sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ConnectionBanner } from "@/components/shared/connection-banner";
import { STORE_NAME } from "@/lib/brand";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000");
const description =
  `Consulte o cardápio da ${STORE_NAME}, faça seu pedido e acompanhe pelo site.`;
const socialTitle = `${STORE_NAME} | Cardápio e pedidos`;
const socialImage = "/opengraph-image";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: STORE_NAME, template: `%s | ${STORE_NAME}` },
  description,
  applicationName: STORE_NAME,
  keywords: [STORE_NAME, "cardápio online", "pedidos"],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: STORE_NAME,
    title: socialTitle,
    description,
    images: [
      {
        url: socialImage,
        width: 1200,
        height: 630,
        alt: `Cardápio online da ${STORE_NAME}`,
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
  appleWebApp: { capable: true, statusBarStyle: "default", title: STORE_NAME },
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
