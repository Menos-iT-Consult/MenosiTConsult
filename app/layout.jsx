import './globals.css';
import JsonLd from './components/JsonLd';

const { MAIN_SITE_URL } = require('../lib/seo');
const mainSiteVerification = process.env.GOOGLE_SITE_VERIFICATION;

export const metadata = {
  title: {
    default: 'Menos iT Consult — Empowering Your Business Through Technology',
    template: '%s | Menos iT Consult',
  },
  description:
    'Menos iT Consult provides top-notch IT consulting services to small businesses in Ghana. Network design, cybersecurity, cloud solutions and more.',
  metadataBase: new URL(MAIN_SITE_URL),
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    images: [
      {
        url: '/assets/logo-black.png',
        width: 1254,
        height: 1254,
        alt: 'Menos iT Consult logo',
      },
    ],
  },
  twitter: {
    card: 'summary',
    images: ['/assets/logo-black.png'],
  },
  ...(mainSiteVerification
    ? { verification: { google: mainSiteVerification } }
    : {}),
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/assets/favicon.png', type: 'image/png' },
      { url: '/assets/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: '/assets/apple-touch-icon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1.0,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Menos iT Consult',
            url: MAIN_SITE_URL,
            logo: new URL('/assets/logo-black.png', MAIN_SITE_URL).href,
            description:
              'IT consulting and technology services for businesses in Ghana.',
            areaServed: [
              {
                '@type': 'Place',
                name: 'Accra, Greater Accra Region, Ghana',
              },
              {
                '@type': 'Country',
                name: 'Ghana',
              },
            ],
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        {children}
      </body>
    </html>
  );
}
