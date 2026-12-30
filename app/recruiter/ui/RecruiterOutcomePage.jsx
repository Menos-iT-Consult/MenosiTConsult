'use client';

import { useEffect, useState } from 'react';
import SidebarIcon from '../../components/SidebarIcon';

async function readJson(url) {
  const response = await fetch(url, { credentials: 'same-origin' });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) window.location.replace('/recruiter/login');
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export default function RecruiterOutcomePage({ outcome }) {
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const items = await readJson('/api/recruiter/applications');
        if (active) setApplications(items.filter((item) => item.status === outcome));
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not load applicants.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [outcome]);

  const visible = applications.filter((application) =>
    `${application.name} ${application.email} ${application.postingTitle}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );
  const label = outcome === 'passed' ? 'Passed applicants' : 'Failed applicants';

  return (
    <main className="staff-dashboard recruiter-shell">
      <header className="staff-dashboard-header">
        <a className="staff-brand" href="/recruiter/portal">
          <img src="/assets/logo-black.png" alt="" />
          <span>Menos iT Consult <small>Recruiter Portal</small></span>
        </a>
        <a className="staff-signout" href="/recruiter/portal">Back to workspace</a>
      </header>
      <div className="staff-dashboard-layout">
        <aside className="staff-sidebar">
          <p className="staff-sidebar-heading">Recruitment</p>
          <nav className="staff-tool-nav" aria-label="Recruiter outcome tools">
            <a href="/recruiter/portal"><span className="staff-nav-icon"><SidebarIcon name="assigned" /></span><span>Assigned applicants</span></a>
            <a href="/recruiter/passed" className={outcome === 'passed' ? 'is-active' : ''}><span className="staff-nav-icon"><SidebarIcon name="passed" /></span><span>Passed applicants</span><span className="staff-nav-count">{outcome === 'passed' ? applications.length : ''}</span></a>
            <a href="/recruiter/failed" className={outcome === 'failed' ? 'is-active' : ''}><span className="staff-nav-icon"><SidebarIcon name="failed" /></span><span>Failed applicants</span><span className="staff-nav-count">{outcome === 'failed' ? applications.length : ''}</span></a>
          </nav>
        </aside>
        <section className="staff-dashboard-content">
          <div className="staff-welcome">
            <div>
              <p className="staff-eyebrow">INTERVIEW OUTCOMES</p>
              <h1>{label}</h1>
              <p>Review applicants marked as {outcome} after their interviews.</p>
            </div>
            <div className="staff-task-count"><strong>{applications.length}</strong><span>{outcome} applicants</span></div>
          </div>
          {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
          {loading ? <div className="staff-empty">Loading applicants…</div> : (
            <section className="recruiter-tool-card">
              <label className="staff-filter-search">
                Search applicants
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, or role" />
              </label>
              {!visible.length ? <p className="staff-tool-muted">No {outcome} applicants match this view.</p> : (
                <div className="staff-tool-list">
                  {visible.map((application) => (
                    <article className="staff-tool-card" key={application.id}>
                      <div className="staff-tool-card-heading">
                        <h2>{application.name}</h2>
                        <span className={`staff-status staff-status--${application.status}`}>{application.status}</span>
                      </div>
                      <p>{application.postingTitle} · {application.email}</p>
                      <p>{application.phone || 'No phone provided'}</p>
                      <a className="staff-tool-button" href={`/recruiter/portal?application=${encodeURIComponent(application.id)}`}>Open in recruitment workspace</a>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </section>
      </div>
    </main>
  );
}
