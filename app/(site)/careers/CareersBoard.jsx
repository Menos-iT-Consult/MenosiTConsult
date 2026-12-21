'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

function displayDeadline(value) {
  if (!value) return 'Open until filled';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? 'Open until filled' : `Apply by ${date.toLocaleDateString()}`;
}

export default function CareersBoard() {
  const [postings, setPostings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/content/careers', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load career opportunities.');
        if (active) setPostings(Array.isArray(result) ? result : []);
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'Could not load career opportunities.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <main className="careers-page">
      <section className="careers-hero">
        <div className="container careers-hero-grid">
          <div className="careers-hero-copy">
            <span className="section-label">Join our team</span>
            <h1>Build what comes next with us.</h1>
            <p>Explore opportunities to learn, contribute, and grow with Menos iT Consult.</p>
          </div>
          <figure className="careers-hero-photo">
            <img
              src="/assets/main-site/business-teamwork.webp"
              alt="Colleagues sharing ideas and working together around a meeting table."
              width="1440"
              height="960"
              fetchPriority="high"
            />
            <figcaption>Representative stock photo · Pexels</figcaption>
          </figure>
        </div>
      </section>

      <section className="container careers-content" aria-labelledby="open-roles-heading">
        <div className="careers-heading">
          <div>
            <h2 id="open-roles-heading">Open opportunities</h2>
            <p>Applications are reviewed by our team. A CV or resume is welcome but optional.</p>
          </div>
          <span className="careers-count">{postings.length} {postings.length === 1 ? 'opening' : 'openings'}</span>
        </div>

        {loadError && <p className="careers-message careers-message-error" role="alert">{loadError}</p>}
        {loading ? (
          <p className="careers-empty">Loading opportunities…</p>
        ) : postings.length ? (
          <div className="careers-list">
            {postings.map((posting) => (
              <article className="careers-card" key={posting.id}>
                <div className="careers-card-top">
                  <span className="careers-type">{posting.type === 'internship' ? 'Internship' : 'Job'}</span>
                  <span className="careers-deadline">{displayDeadline(posting.deadline)}</span>
                </div>
                <h3>{posting.title}</h3>
                <p className="careers-summary">{posting.summary}</p>
                <div className="careers-meta">
                  {posting.department && <span>{posting.department}</span>}
                  <span>{posting.location}</span>
                  <span>{posting.employmentType}</span>
                </div>
                <details className="careers-details">
                  <summary>Role details</summary>
                  <p>{posting.description}</p>
                  {posting.requirements && (
                    <div>
                      <h4>What we’re looking for</h4>
                      <p>{posting.requirements}</p>
                    </div>
                  )}
                </details>
                <Link
                  className="btn btn-primary"
                  href={`/careers/apply/${encodeURIComponent(String(posting.id))}`}
                >
                  Apply for this role
                </Link>
              </article>
            ))}
          </div>
        ) : !loadError ? (
          <div className="careers-empty">
            <h3>No open roles right now</h3>
            <p>Please check back later for job and internship opportunities.</p>
          </div>
        ) : null}

      </section>
    </main>
  );
}
