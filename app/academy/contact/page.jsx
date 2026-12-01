import AcademyPublicHeader from '../AcademyPublicHeader';
import AcademyContactForm from './AcademyContactForm';
import AcademyFooter from '../AcademyFooter';

export const metadata = {
  title: 'Contact MITA IT Academy',
  description: 'Contact the MITA IT Academy admissions and support team.',
  alternates: { canonical: '/contact' },
  openGraph: {
    type: 'website',
    siteName: 'MITA IT Academy',
    title: 'Contact MITA IT Academy',
    description: 'Contact the MITA IT Academy admissions and support team in Ghana.',
    url: '/contact',
    images: ['/assets/academy-logo-white.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact MITA IT Academy',
    description: 'Contact the MITA IT Academy admissions and support team in Ghana.',
    images: ['/assets/academy-logo-white.png'],
  },
};

export default function AcademyContactPage() {
  return (
    <main className="academy-welcome academy-contact-page">
      <AcademyPublicHeader
        links={[
          { href: '/academy#programs', label: 'Programs' },
          { href: '/academy#about', label: 'About MITA' },
          { href: '/academy#admissions', label: 'Admissions' },
          { href: '/academy/contact', label: 'Contact' },
        ]}
        actionHref="/academy/register"
        actionLabel="Apply now"
      />

      <section className="academy-contact-hero">
        <div className="academy-container">
          <p className="academy-section-kicker">We&apos;re here to help</p>
          <h1>Contact the Academy</h1>
          <p>Ask us about admissions, programs, or your student account. Our team will get back to you.</p>
        </div>
      </section>

      <AcademyContactForm />
      <AcademyFooter />
    </main>
  );
}
