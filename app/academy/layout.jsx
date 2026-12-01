import './portal.css';
import '../../styles/academy-welcome.css';
import JsonLd from '../components/JsonLd';

const { ACADEMY_SITE_URL, MAIN_SITE_URL } = require('../../lib/seo');
const academyVerification = process.env.ACADEMY_GOOGLE_SITE_VERIFICATION;

export const metadata = {
  title: 'MITA IT Academy',
  description:
    'Explore practical IT training in network engineering, cybersecurity, and cloud computing at Menos iT Consult Academy.',
  metadataBase: new URL(ACADEMY_SITE_URL),
  openGraph: {
    type: 'website',
    siteName: 'MITA IT Academy',
    title: 'MITA IT Academy',
    description:
      'Explore practical IT training and current programs at Menos iT Consult Academy in Ghana.',
    images: ['/assets/academy-logo-white.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MITA IT Academy',
    description: 'Explore practical IT training and current programs in Ghana.',
    images: ['/assets/academy-logo-white.png'],
  },
  icons: {
    icon: '/assets/academy-logo-white.png',
    shortcut: '/assets/academy-logo-white.png',
    apple: '/assets/academy-logo-white.png',
  },
  ...(academyVerification
    ? { verification: { google: academyVerification } }
    : {}),
};

export default function AcademyRootLayout({ children }) {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'EducationalOrganization',
          name: 'MITA IT Academy',
          url: ACADEMY_SITE_URL,
          logo: new URL('/assets/academy-logo-white.png', ACADEMY_SITE_URL).href,
          description:
            'MITA IT Academy is the technology education institution of Menos iT Consult in Ghana.',
          parentOrganization: {
            '@type': 'Organization',
            name: 'Menos iT Consult',
            url: MAIN_SITE_URL,
          },
          areaServed: {
            '@type': 'Country',
            name: 'Ghana',
          },
        }}
      />
      {children}
    </>
  );
}
