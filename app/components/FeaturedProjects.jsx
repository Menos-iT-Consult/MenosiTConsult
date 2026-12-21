'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import { projectImage, projectServiceName } from '@/lib/project-display';

export default function FeaturedProjects() {
  const [projects, setProjects] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    fetch('/api/content/projects', { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`Projects request failed (${response.status}).`);
        return response.json();
      })
      .then((items) => {
        if (!active) return;
        const published = Array.isArray(items) ? items : [];
        setProjects(published.filter((project) => project.featured).slice(0, 3));
        setStatus('ready');
      })
      .catch((error) => {
        console.error('Failed to load featured case studies:', error);
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  if (status === 'ready' && !projects.length) return null;

  return (
    <section className="section home-case-studies">
      <div className="container">
        <Reveal as="div" className="section-label">Selected work</Reveal>
        <Reveal as="h2" className="section-title">Featured case studies</Reveal>
        <Reveal as="p" className="section-sub">
          Explore projects and outcomes that our team has chosen to publish.
        </Reveal>
        {status === 'loading' ? <p role="status">Loading featured case studies…</p> : null}
        {status === 'error' ? <p role="status">Featured case studies are unavailable right now.</p> : null}
        {projects.length ? (
          <>
            <div className="home-case-study-grid">
              {projects.map((project) => (
                <article className="home-case-study-card" key={project.id}>
                  <img src={projectImage(project)} alt="" loading="lazy" />
                  <div>
                    <p className="home-case-study-category">{projectServiceName(project.category)}</p>
                    <h3>{project.title}</h3>
                    {project.challenge ? <p>{project.challenge}</p> : null}
                    <Link href={`/portfolio/${encodeURIComponent(String(project.id))}`}>
                      Read case study →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
            <div className="home-case-study-more">
              <Link href="/portfolio" className="btn btn-ghost">Browse all case studies</Link>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
