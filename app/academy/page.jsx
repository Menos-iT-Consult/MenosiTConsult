import Link from 'next/link';
import ProgramCards from './ProgramCards';
import AcademyPortalLink from './AcademyPortalLink';
import AcademyHeroMedia from './AcademyHeroMedia';
import AcademyFooter from './AcademyFooter';

const academy = require('../../backend/academy-db');

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'MITA IT Academy | Practical Technology Training',
  description:
    'Start learning technology with MITA, Menos iT Consult Academy. Explore network engineering, cybersecurity, and cloud computing programs.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'MITA IT Academy',
    title: 'MITA IT Academy | Practical Technology Training',
    description:
      'Explore current IT programs and practical technology learning at Menos iT Consult Academy in Ghana.',
    url: '/',
    images: ['/assets/academy-logo-white.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MITA IT Academy | Practical Technology Training',
    description: 'Explore current IT programs and practical technology learning in Ghana.',
    images: ['/assets/academy-logo-white.png'],
  },
};

const subjectGuides = [
  {
    slug: 'software-engineering',
    name: 'Software Engineering',
    description: 'Understand the process of designing, building, testing, and maintaining software.',
  },
  {
    slug: 'cloud-computing',
    name: 'Cloud Computing',
    description: 'Explore how internet-based computing services, infrastructure, and data are managed.',
  },
  {
    slug: 'cybersecurity',
    name: 'Cybersecurity',
    description: 'Learn the fundamentals of protecting systems, information, and people from digital risks.',
  },
  {
    slug: 'internet-of-things',
    name: 'Internet of Things (IoT)',
    description: 'See how connected devices, sensors, networks, and software work together.',
  },
  {
    slug: 'database-administration',
    name: 'Database Administration',
    description: 'Explore the practices used to organize, protect, back up, and maintain data systems.',
  },
];

async function loadPublicPrograms() {
  try {
    const programs = await academy.listPrograms({ publishedOnly: true });
    return {
      programs: programs.map((program) => ({
        id: program.id,
        code: program.code,
        name: program.name,
        description: program.description,
        durationSemesters: program.durationSemesters,
      })),
      error: '',
    };
  } catch (error) {
    console.error('Failed to server-render public Academy programs:', error);
    return {
      programs: [],
      error: 'Available programs are temporarily unavailable. Please try again or contact the academy.',
    };
  }
}

const benefits = [
  {
    number: '01',
    title: 'Learn by doing',
    description:
      'Build your understanding through practical topics and technology challenges grounded in real IT work.',
  },
  {
    number: '02',
    title: 'Follow a clear path',
    description:
      'Choose a program and progress through a structured course of study, one semester at a time.',
  },
  {
    number: '03',
    title: 'Keep your progress close',
    description:
      'Once admitted, use the student portal to follow your courses, schedule, assignments, and results.',
  },
];

const steps = [
  {
    number: '1',
    title: 'Choose a program',
    description: 'Explore the available IT programs and select the area you want to study.',
  },
  {
    number: '2',
    title: 'Send your application',
    description: 'Complete the short application form with your contact details and program choice.',
  },
  {
    number: '3',
    title: 'Hear from admissions',
    description: 'The academy will review your application and contact you with the next steps.',
  },
];

export default async function AcademyWelcomePage() {
  const { programs, error } = await loadPublicPrograms();

  return (
    <main className="academy-welcome">
      <header className="academy-header">
        <div className="academy-container academy-header-inner">
          <Link className="academy-brand" href="/academy" aria-label="MITA Academy home">
            <img src="/assets/academy-logo-white.png" alt="" />
          </Link>
          <nav className="academy-main-nav" aria-label="Main navigation">
            <a href="#programs">Programs</a>
            <a href="#about">About MITA</a>
            <a href="#admissions">Admissions</a>
            <Link href="/academy/contact">Contact</Link>
          </nav>
          <div className="academy-header-actions">
            <AcademyPortalLink className="academy-login-link" />
            <Link className="academy-button academy-button-small" href="/academy/register">Apply now</Link>
          </div>
        </div>
      </header>

      <section className="academy-hero">
        <div className="academy-hero-orb academy-hero-orb-one" />
        <div className="academy-hero-orb academy-hero-orb-two" />
        <div className="academy-container academy-hero-grid">
          <div className="academy-hero-copy">
            <p className="academy-eyebrow"><span /> Menos iT Consult · Ghana</p>
            <h1>Build skills for a future in <em>technology.</em></h1>
            <p className="academy-hero-lead">
              Explore practical IT training designed to help you understand technology,
              solve problems, and keep growing.
            </p>
            <div className="academy-hero-actions">
              <Link className="academy-button" href="/academy/register">
                Start your application <span aria-hidden="true">→</span>
              </Link>
              <a className="academy-text-link" href="#programs">Explore programs</a>
            </div>
            <div className="academy-hero-note">
              <span className="academy-note-mark" aria-hidden="true">✓</span>
              <span>Applications are reviewed by the academy admissions team.</span>
            </div>
          </div>

          <figure className="academy-hero-media">
            <AcademyHeroMedia
              src="/assets/academy/computer-lab-learning.mp4"
              poster="/assets/academy/computer-lab-learning-poster.jpg"
              alt="Illustrative stock footage of students learning in a computer lab; not MITA students."
            />
            <div className="academy-hero-media-shade" aria-hidden="true" />
            <div className="academy-hero-media-grid" aria-hidden="true" />
            <div className="academy-hero-media-orbit academy-hero-media-orbit-one" aria-hidden="true" />
            <div className="academy-hero-media-orbit academy-hero-media-orbit-two" aria-hidden="true" />
            <div className="academy-hero-media-caption">
              <span>Explore · Learn · Grow</span>
              <strong>Build skills for what comes next.</strong>
            </div>
            <figcaption className="academy-stock-caption">Representative stock footage · Pexels</figcaption>
          </figure>
        </div>
        <div className="academy-hero-bottom">
          <div className="academy-container academy-hero-bottom-inner">
            <span>Explore. Learn. Grow.</span>
            <a href="#about">Discover the MITA approach <span aria-hidden="true">↓</span></a>
          </div>
        </div>
      </section>

      <section className="academy-section academy-programs" id="programs">
        <div className="academy-container">
          <div className="academy-section-heading">
            <div>
              <p className="academy-section-kicker">Find your direction</p>
              <h2>Choose where to begin.</h2>
            </div>
            <p>
              Explore our available programs and find the technology path that interests you.
            </p>
          </div>
          <ProgramCards initialPrograms={programs} initialError={error} />
        </div>
      </section>

      <section className="academy-section academy-programs" id="subject-guides">
        <div className="academy-container">
          <div className="academy-section-heading">
            <div>
              <p className="academy-section-kicker">Explore technology fields</p>
              <h2>Subject guides for future technologists.</h2>
            </div>
            <p>
              These guides introduce technology fields. They are informational and
              are not a list of programs currently open for applications.
            </p>
          </div>
          <div className="academy-program-grid">
            {subjectGuides.map((subject, index) => (
              <article className="academy-program-card" key={subject.slug}>
                <div className={`academy-program-icon academy-program-icon-${index % 3}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                </div>
                <p className="academy-program-code">MITA SUBJECT GUIDE</p>
                <h3>{subject.name}</h3>
                <p className="academy-program-description">{subject.description}</p>
                <div className="academy-program-footer">
                  <span>Explore the field</span>
                  <Link href={`/academy/subjects/${subject.slug}`} aria-label={`Read the ${subject.name} subject guide`}>
                    Read guide <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="academy-section academy-about" id="about">
        <div className="academy-container academy-about-grid">
          <div className="academy-about-intro">
            <p className="academy-section-kicker">The MITA approach</p>
            <h2>Technology is learned by doing.</h2>
            <p>
              MITA — Menos iT Consult Academy — helps learners build a strong foundation
              in today’s technology fields through focused programs and guided learning.
            </p>
            <Link className="academy-text-link" href="/academy/register">
              Take the first step <span aria-hidden="true">→</span>
            </Link>
            <figure className="academy-about-photo">
              <img
                src="/assets/academy/student-study.jpg"
                alt="Representative stock photo of a student reviewing course notes; not a MITA student."
                loading="lazy"
                width="1600"
                height="900"
              />
              <figcaption>Curiosity grows when we learn together.</figcaption>
            </figure>
          </div>
          <div className="academy-benefits">
            {benefits.map((benefit) => (
              <article className="academy-benefit" key={benefit.number}>
                <span>{benefit.number}</span>
                <div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="academy-section academy-admissions" id="admissions">
        <div className="academy-container">
          <div className="academy-admissions-heading">
            <p className="academy-section-kicker">A simple start</p>
            <h2>Your next step starts here.</h2>
            <p>Submit an application and the admissions team will guide you from there.</p>
          </div>
          <div className="academy-steps">
            {steps.map((step) => (
              <article className="academy-step" key={step.number}>
                <span className="academy-step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
          <div className="academy-admissions-cta">
            <div>
              <h3>Ready to get started?</h3>
              <p>Tell us what you want to study. We’ll take it from there.</p>
            </div>
            <Link className="academy-button academy-button-light" href="/academy/register">
              Apply to MITA <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="academy-portal-cta">
        <div className="academy-container academy-portal-cta-inner">
          <div>
            <p className="academy-section-kicker">Already a student?</p>
            <h2>Your learning, all in one place.</h2>
            <p>Sign in to see your courses, upcoming work, grades, and class schedule.</p>
          </div>
          <AcademyPortalLink
            className="academy-button"
            signedOutLabel="Open student portal →"
            signedInLabel="Open portal →"
          />
        </div>
      </section>

      <AcademyFooter />
    </main>
  );
}
