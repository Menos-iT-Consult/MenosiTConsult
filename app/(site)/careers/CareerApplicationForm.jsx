'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function CareerApplicationForm({ postingId }) {
  const [posting, setPosting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setPosting(null);
    setApplicationError('');
    setSuccess('');

    fetch('/api/content/careers', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load career opportunities.');
        if (!Array.isArray(result)) throw new Error('Could not load career opportunities.');
        if (active) {
          setPosting(result.find((item) => String(item.id) === postingId) || null);
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message || 'Could not load career opportunities.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [postingId]);

  async function submitApplication(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setApplicationError('');
    try {
      const response = await fetch('/api/content/careers', {
        method: 'POST',
        body: new FormData(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit your application.');
      setSuccess(result.message || 'Your application has been submitted. Thank you for your interest.');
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
        <div className="container">
          <span className="section-label">Career application</span>
          <h1>{posting ? `Apply for ${posting.title}` : 'Apply for an opportunity'}</h1>
          {posting && (
            <p>
              {posting.type === 'internship' ? 'Internship' : 'Job'}
              {posting.department ? ` · ${posting.department}` : ''}
              {posting.location ? ` · ${posting.location}` : ''}
            </p>
          )}
        </div>
      </section>

      <section className="container careers-content">
        <Link className="btn btn-ghost" href="/careers">
          Back to all opportunities
        </Link>

        {loading ? (
          <p className="careers-empty" role="status">Loading this opportunity…</p>
        ) : loadError ? (
          <p className="careers-message careers-message-error" role="alert">{loadError}</p>
        ) : !posting ? (
          <div className="careers-empty" role="status">
            <h2>This opportunity is no longer available</h2>
            <p>Please return to the careers page to view current openings.</p>
          </div>
        ) : (
          <section className="careers-application" aria-labelledby="application-heading">
            <div className="careers-heading">
              <div>
                <span className="section-label">Application</span>
                <h2 id="application-heading">{posting.title}</h2>
                <p>{posting.summary}</p>
              </div>
            </div>

            {applicationError && <p className="careers-message careers-message-error" role="alert">{applicationError}</p>}
            {success ? (
              <div className="careers-message careers-message-success" role="status">
                <p>{success}</p>
                <Link href="/careers">View other opportunities</Link>
              </div>
            ) : (
              <form className="careers-form" onSubmit={submitApplication}>
                <input type="hidden" name="postingId" value={posting.id} />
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
                  <span>
                    I agree that Menos iT Consult may use my application details to assess my candidacy.
                    Application details are kept for up to 12 months after the role closes. See our{' '}
                    <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
                  </span>
                </label>
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit application'}
                </button>
              </form>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
