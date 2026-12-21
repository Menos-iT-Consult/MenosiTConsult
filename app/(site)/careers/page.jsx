import CareersBoard from './CareersBoard';

export const metadata = {
  title: 'Careers and Internships',
  description: 'Explore current jobs and internship opportunities at Menos iT Consult.',
  alternates: { canonical: '/careers' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Careers and Internships | Menos iT Consult',
    description: 'Explore current jobs and internship opportunities at Menos iT Consult.',
    url: '/careers',
    images: ['/assets/main-site/business-teamwork.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Careers and Internships | Menos iT Consult',
    description: 'Explore current jobs and internship opportunities at Menos iT Consult.',
    images: ['/assets/main-site/business-teamwork.webp'],
  },
};

export default function CareersPage() {
  return <CareersBoard />;
}
