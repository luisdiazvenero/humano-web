import type { Metadata } from "next"
import Script from "next/script"
import { headers } from "next/headers"
// Commented temporarily for build - fonts work fine in production
// import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { OG_IMAGE, SITE_URL } from "@/lib/web/site"

// const geistSans = Geist({
//   variable: "--font-geist-sans",
//   subsets: ["latin"],
// })

// const geistMono = Geist_Mono({
//   variable: "--font-geist-mono",
//   subsets: ["latin"],
// })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Hotel HUMANO · Miraflores",
  description:
    "Hotel Humano en Miraflores, Lima. Tribute Portfolio by Marriott con diseño único, experiencias locales y conexión auténtica con la ciudad.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    siteName: "Hotel Humano",
    locale: "es_PE",
    alternateLocale: ["en_US"],
    images: [
      {
        url: OG_IMAGE.url,
        width: OG_IMAGE.width,
        height: OG_IMAGE.height,
        alt: OG_IMAGE.alt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hotel HUMANO · Miraflores",
    description:
      "Hotel Humano en Miraflores, Lima. Tribute Portfolio by Marriott con diseño único, experiencias locales y conexión auténtica con la ciudad.",
    images: [OG_IMAGE.url],
  },
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders = await headers()
  const pathname = requestHeaders.get("x-pathname") || ""
  const lang = pathname.startsWith("/en") ? "en" : "es"
  // En el admin interno no se carga analítica: la ruta secreta no debe
  // acabar en los informes de Google
  const isAdmin = requestHeaders.get("x-admin") === "1"
  return (
    <html lang={lang}>
      <body
        className="font-sans bg-background text-foreground antialiased"
      >
        {isAdmin ? null : (
          <>
            <Script src="https://www.googletagmanager.com/gtag/js?id=G-72C40YXW4P" strategy="afterInteractive" />
            <Script id="google-analytics" strategy="afterInteractive">{`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-72C40YXW4P');
              gtag('config', 'AW-18340821016');
              gtag('event', 'conversion', {
                'send_to': 'AW-18340821016/5WN2CKKlltQcEJjwyqlE',
                'value': 1.0,
                'currency': 'USD'
              });
            `}</Script>
          </>
        )}
        {children}
      </body>
    </html>
  )
}