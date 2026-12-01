import Link from 'next/link';
import { notFound } from 'next/navigation';
import AcademyFooter from '../../AcademyFooter';
import AcademyPortalLink from '../../AcademyPortalLink';
import JsonLd from '@/app/components/JsonLd';

const { ACADEMY_SITE_URL, breadcrumbStructuredData } = require('../../../../lib/seo');

const subjects = {
  'software-engineering': {
    name: 'Software Engineering',
    title: 'Software Engineering: A Field Guide | MITA Academy',
    description:
      'Explore what software engineering involves, from understanding a problem to testing and maintaining software. A MITA Academy subject guide for learners in Ghana.',
    introduction:
      'Software engineering applies structured methods to building and maintaining software. It brings together problem-solving, programming, design, testing, and collaboration so that software can meet real needs and remain dependable over time.',
    sections: [
      {
        title: 'From a problem to working software',
        body:
          'A software project begins by understanding who needs the product and what it must do. Engineers then plan a design, implement it, test expected and unusual cases, release it, and maintain it as needs change.',
      },
      {
        title: 'Foundations to explore',
        body:
          'Useful foundations include programming concepts, logical reasoning, algorithms, data structures, version control, testing, and clear technical documentation. The right tools depend on the problem and the environment.',
      },
      {
        title: 'Questions that guide good engineering',
        body:
          'Who will use the software? What constraints matter? How will correctness and security be checked? How can the system be changed safely later? Asking these questions early helps teams make thoughtful technical decisions.',
      },
    ],
  },
  'cloud-computing': {
    name: 'Cloud Computing',
    title: 'Cloud Computing: A Field Guide | MITA Academy',
    description:
      'Learn the building blocks of cloud computing, including compute, storage, networking, security, and service management. A MITA Academy guide for Ghanaian learners.',
    introduction:
      'Cloud computing provides access to computing resources and services over a network. Organizations use cloud services for workloads such as applications, file storage, databases, and backup, choosing resources to match their needs.',
    sections: [
      {
        title: 'The building blocks',
        body:
          'Cloud environments combine compute, storage, networking, identity, and managed services. Workloads can use public, private, or hybrid environments, depending on technical requirements and organizational constraints.',
      },
      {
        title: 'Designing for responsibility',
        body:
          'Cloud design involves access control, data protection, availability, recovery planning, performance, and cost visibility. Providers and customers share security responsibilities, so teams need to understand which controls they manage.',
      },
      {
        title: 'Planning a cloud decision',
        body:
          'Before moving a workload, consider its dependencies, data location, expected usage, recovery needs, and operating costs. A clear plan helps teams compare options and avoid treating migration as a simple copy-and-paste exercise.',
      },
    ],
  },
  cybersecurity: {
    name: 'Cybersecurity',
    title: 'Cybersecurity: A Field Guide | MITA Academy',
    description:
      'Explore cybersecurity fundamentals: understanding risk, protecting accounts and systems, and responding responsibly to incidents. A MITA Academy guide for Ghana.',
    introduction:
      'Cybersecurity is the practice of reducing risks to systems, services, and information. It combines people, processes, and technology to protect confidentiality, integrity, and availability.',
    sections: [
      {
        title: 'Start with risk and protection',
        body:
          'A security program identifies important assets, considers plausible threats, and selects proportionate safeguards. Strong account security, controlled access, updates, backups, and user awareness all contribute to reducing risk.',
      },
      {
        title: 'Security is an ongoing process',
        body:
          'Organizations review configurations, monitor for unusual activity, maintain recovery plans, and learn from incidents. No single product removes every risk; layered controls and clear responsibilities matter.',
      },
      {
        title: 'Learn and practise responsibly',
        body:
          'Cybersecurity learning should use systems and exercises that are explicitly authorized. Ethical practice respects privacy, follows applicable rules, and focuses on helping system owners understand and improve their defenses.',
      },
    ],
  },
  'internet-of-things': {
    name: 'Internet of Things (IoT)',
    title: 'Internet of Things (IoT): A Field Guide | MITA Academy',
    description:
      'Discover how connected devices, sensors, networks, and software form Internet of Things systems, and what engineers consider when designing them.',
    introduction:
      'The Internet of Things describes physical devices that collect or exchange data through connected systems. IoT projects bring together electronics, software, networking, data handling, and decisions about privacy and security.',
    sections: [
      {
        title: 'How an IoT system works',
        body:
          'A device may use a sensor to gather information, process some of it locally, and send selected data through a network to an application or service. The system can then present information or trigger an action.',
      },
      {
        title: 'Design for reliability and safety',
        body:
          'IoT design considers power, connectivity, device identity, software updates, data protection, and what happens when a connection fails. Devices should collect only the data needed for their purpose and protect it throughout its lifecycle.',
      },
      {
        title: 'Think across the whole system',
        body:
          'A connected product is more than its sensor. Its devices, communications, software, data storage, users, and maintenance all affect whether it is useful and dependable.',
      },
    ],
  },
  'database-administration': {
    name: 'Database Administration',
    title: 'Database Administration: A Field Guide | MITA Academy',
    description:
      'Learn what database administration covers, including data integrity, access, backup and recovery, performance, and ongoing operations.',
    introduction:
      'Database administration focuses on keeping data systems organized, available, protected, and reliable. It combines an understanding of data structures with careful operational practices.',
    sections: [
      {
        title: 'Understand the data and its structure',
        body:
          'Database work begins with understanding how information relates, how it is stored, and how applications use it. Thoughtful schemas and constraints help maintain accurate, consistent records.',
      },
      {
        title: 'Protect and recover information',
        body:
          'Administrators manage access, monitor system health, and plan backups and recovery. A backup strategy is only useful when restoration can be tested and the recovery approach matches the importance of the data.',
      },
      {
        title: 'Keep systems healthy over time',
        body:
          'Monitoring, performance checks, updates, and capacity planning help databases remain dependable as workloads change. Good operational records make it easier to understand changes and respond to problems.',
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(subjects).map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const subject = subjects[slug];
  if (!subject) {
    return {
      title: 'Subject guide not found | MITA Academy',
      robots: { index: false, follow: false },
    };
  }

  const canonical = `/academy/subjects/${slug}`;
  const url = new URL(canonical, ACADEMY_SITE_URL).href;
  return {
    title: subject.title,
    description: subject.description,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      siteName: 'MITA IT Academy',
      title: subject.title,
      description: subject.description,
      url,
    },
    twitter: {
      card: 'summary',
      title: subject.title,
      description: subject.description,
    },
  };
}

export default async function AcademySubjectPage({ params }) {
  const { slug } = await params;
  const subject = subjects[slug];
  if (!subject) notFound();

  return (
    <main className="academy-welcome academy-subject-page">
      <JsonLd
        data={breadcrumbStructuredData(
          [
            { name: 'MITA IT Academy', path: '/' },
            { name: 'Subject guides', path: '/academy#subject-guides' },
            { name: subject.name, path: `/academy/subjects/${slug}` },
          ],
          ACADEMY_SITE_URL
        )}
      />
      <header className="academy-header">
        <div className="academy-container academy-header-inner">
          <Link className="academy-brand" href="/academy" aria-label="MITA Academy home">
            <img src="/assets/academy-logo-white.png" alt="" />
          </Link>
          <nav className="academy-main-nav" aria-label="Main navigation">
            <Link href="/academy#programs">Programs</Link>
            <Link href="/academy#subject-guides">Subject guides</Link>
            <Link href="/academy#admissions">Admissions</Link>
            <Link href="/academy/contact">Contact</Link>
          </nav>
          <div className="academy-header-actions">
            <AcademyPortalLink className="academy-login-link" />
            <Link className="academy-button academy-button-small" href="/academy/contact">
              Ask admissions
            </Link>
          </div>
        </div>
      </header>

      <section className="academy-contact-hero">
        <div className="academy-container">
          <nav className="academy-subject-breadcrumb" aria-label="Breadcrumb">
            <Link href="/academy">MITA IT Academy</Link>
            <span aria-hidden="true">/</span>
            <Link href="/academy#subject-guides">Subject guides</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{subject.name}</span>
          </nav>
          <p className="academy-section-kicker">MITA subject guide · Ghana</p>
          <h1>{subject.name}</h1>
          <p>{subject.introduction}</p>
        </div>
      </section>

      <section className="academy-section academy-about">
        <div className="academy-container">
          <div className="academy-about-intro">
            <p className="academy-section-kicker">Explore the field</p>
            <h2>What to understand about {subject.name}</h2>
            <p>
              This is an informational guide, not a statement that this subject is
              currently open as an MITA admissions program. Contact the admissions
              team for current program availability and application details.
            </p>
          </div>
          <div className="academy-benefits">
            {subject.sections.map((section, index) => (
              <article className="academy-benefit" key={section.title}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{section.title}</h3>
                  <p>{section.body}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="academy-admissions-cta">
            <div>
              <h3>Looking for current study options?</h3>
              <p>Ask MITA admissions which programs are open and what they cover.</p>
            </div>
            <Link className="academy-button academy-button-light" href="/academy/contact">
              Contact admissions <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="academy-section academy-programs">
        <div className="academy-container">
          <div className="academy-section-heading">
            <div>
              <p className="academy-section-kicker">Keep exploring</p>
              <h2>More technology subject guides</h2>
            </div>
            <p>Browse other informational guides from MITA IT Academy.</p>
          </div>
          <div className="academy-program-grid">
            {Object.entries(subjects)
              .filter(([otherSlug]) => otherSlug !== slug)
              .map(([otherSlug, otherSubject], index) => (
                <article className="academy-program-card" key={otherSlug}>
                  <div className={`academy-program-icon academy-program-icon-${index % 3}`}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <p className="academy-program-code">MITA SUBJECT GUIDE</p>
                  <h3>{otherSubject.name}</h3>
                  <p className="academy-program-description">{otherSubject.description}</p>
                  <div className="academy-program-footer">
                    <span>Explore the field</span>
                    <Link href={`/academy/subjects/${otherSlug}`}>
                      Read guide <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>
              ))}
          </div>
        </div>
      </section>

      <AcademyFooter />
    </main>
  );
}
