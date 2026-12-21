'use client';

import { useEffect, useState } from 'react';

function displayDeadline(value) {
  if (!value) return 'Open until filled';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? 'Open until filled' : `Apply by ${date.toLocaleDateString()}`;
}

export default function CareersBoard() {
  const [postings, setPostings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedPosting, setSelectedPosting] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [success, setSuccess] = useState('');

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

  async function submitApplication(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setApplicationError('');
    setSuccess('');
    try {
      const response = await fetch('/api/content/careers', {
        method: 'POST',
        body: new FormData(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit your application.');
      setSuccess(result.message || 'Your application has been submitted.');
      setSelectedPosting(null);
      form.reset();
    } catch (error) {
      setApplicationError(error.message || 'Could not submit your application.');
    } finally {
      setSubmitting(false);
    }
  }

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
        {success && <p className="careers-message careers-message-success" role="status">{success}</p>}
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
                <button
                  className="btn btn-primary"
                  type="button"
                  onClick={() => {
                    setSelectedPosting(posting);
                    setApplicationError('');
                    setSuccess('');
                  }}
                >
                  Apply for this role
                </button>
              </article>
            ))}
          </div>
        ) : !loadError ? (
          <div className="careers-empty">
            <h3>No open roles right now</h3>
            <p>Please check back later for job and internship opportunities.</p>
          </div>
        ) : null}

        {selectedPosting && (
          <section className="careers-application" aria-labelledby="application-heading">
            <div className="careers-heading">
              <div>
                <span className="section-label">Application</span>
                <h2 id="application-heading">{selectedPosting.title}</h2>
              </div>
              <button className="btn btn-ghost" type="button" onClick={() => setSelectedPosting(null)}>
                Cancel
              </button>
            </div>
            {applicationError && <p className="careers-message careers-message-error" role="alert">{applicationError}</p>}
            <form className="careers-form" onSubmit={submitApplication}>
              <input type="hidden" name="postingId" value={selectedPosting.id} />
              <label>
                Full name *
                <input name="name" autoComplete="name" maxLength={120} required />
              </label>
              <div className="careers-form-row">
                <label>
                  Email address *
                  <input name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                <label>
                  Phone number
                  <input name="phone" type="tel" autoComplete="tel" maxLength={30} />
                </label>
              </div>
              <label>
                Cover letter or message
                <textarea name="coverLetter" rows={6} maxLength={4000} placeholder="Tell us why you’re interested in this role." />
              </label>
              <label>
                CV or resume (optional, PDF or DOCX, up to 4 MB)
                <input name="resume" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
              </label>
              <label className="careers-consent">
                <input type="checkbox" name="consent" value="true" required />
                <span>I agree that Menos iT Consult may use my application details to assess my candidacy. Application details are kept for up to 12 months after the role closes. See our <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</span>
              </label>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit application'}
              </button>
            </form>
          </section>
        )}
      </section>
    </main>
  );
}
