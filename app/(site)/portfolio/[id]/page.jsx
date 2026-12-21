import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PageHero from '@/app/components/PageHero';
import Reveal from '@/app/components/Reveal';
import { buildContactHref } from '@/lib/lead-attribution';
import { projectImage, projectServiceName } from '@/lib/project-display';

const db = require('../../../../backend/db');
const { MAIN_SITE_URL, absolutePublicImageUrl } = require('../../../../lib/seo');

export const dynamic = 'force-dynamic';

const getPublishedProject = cache(async (id) => {
  if (typeof id !== 'string' || !id.trim()) return null;
  const project = await db.getProject(id);
  return project?.status === 'published' ? project : null;
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const project = await getPublishedProject(id);
  if (!project) {
    return {
      title: { absolute: 'Case study not found — Menos iT Consult' },
      robots: { index: false, follow: true },
    };
  }

  const title = project.title || 'Case study';
  const description =
    project.challenge ||
    project.description ||
    `A ${projectServiceName(project.category).toLowerCase()} project published by Menos iT Consult.`;
  const url = new URL(`/portfolio/${encodeURIComponent(project.id)}`, MAIN_SITE_URL).href;
  const image = absolutePublicImageUrl(projectImage(project));

  return {
    title: { absolute: `${title} — Menos iT Consult` },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      siteName: 'Menos iT Consult',
      title,
      description,
      url,
      ...(image ? { images: [image] } : {}),
      ...(project.createdAt ? { publishedTime: project.createdAt } : {}),
      ...(project.updatedAt ? { modifiedTime: project.updatedAt } : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function ProjectCaseStudyPage({ params }) {
  const { id } = await params;
  const project = await getPublishedProject(id);
  if (!project) notFound();

  const outcomes = Array.isArray(project.outcomes) ? project.outcomes : [];
  const serviceName = projectServiceName(project.category);

  return (
    <>
      <PageHero imageSrc={projectImage(project)} imageAlt={`Project image for ${project.title}.`}>
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> <Link href="/portfolio">Portfolio</Link> <span>/</span> Case study
        </Reveal>
        <Reveal as="div" className="section-label">{serviceName}</Reveal>
        <Reveal as="h1">{project.title}</Reveal>
        <Reveal as="p">
          {[project.client, project.location, project.year].filter(Boolean).join(' · ')}
        </Reveal>
      </PageHero>

      <section className="section case-study-content">
        <div className="container case-study-container">
          {project.challenge ? (
            <section className="case-study-block">
              <Reveal as="div" className="section-label">The challenge</Reveal>
              <Reveal as="p">{project.challenge}</Reveal>
            </section>
          ) : null}
          {project.solution ? (
            <section className="case-study-block">
              <Reveal as="div" className="section-label">Our approach</Reveal>
              <Reveal as="p">{project.solution}</Reveal>
            </section>
          ) : null}
          {project.description ? (
            <section className="case-study-block">
              <Reveal as="div" className="section-label">Project details</Reveal>
              <Reveal as="p">{project.description}</Reveal>
            </section>
          ) : null}
          {outcomes.length ? (
            <section className="case-study-block">
              <Reveal as="div" className="section-label">Published outcomes</Reveal>
              <Reveal as="ul" className="case-study-outcomes">
                {outcomes.map((outcome, index) => <li key={`${index}-${outcome}`}>{outcome}</li>)}
              </Reveal>
            </section>
          ) : null}
          <Reveal as="div" className="case-study-cta">
            <h2>Discuss a similar project</h2>
            <p>Tell us about your business needs and we can discuss a suitable scope.</p>
            <Link
              href={buildContactHref('case-study-contact', serviceName)}
              className="btn btn-primary"
            >
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
