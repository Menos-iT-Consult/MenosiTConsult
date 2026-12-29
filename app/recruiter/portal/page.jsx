'use client';

import { useEffect, useState } from 'react';

async function requestJson(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) window.location.replace('/recruiter/login');
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export default function RecruiterPortalPage() {
  const [recruiter, setRecruiter] = useState(null);
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [notes, setNotes] = useState([]);
  const [note, setNote] = useState('');
  const [interview, setInterview] = useState({ scheduledAt: '', interviewer: '', location: '', notes: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [session, applicants] = await Promise.all([
        requestJson('/api/recruiter/me'),
        requestJson('/api/recruiter/applications'),
      ]);
      setRecruiter(session.recruiter);
      setApplications(applicants);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the recruiter portal.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function openApplicant(application) {
    setSelected(application);
    setError('');
    try {
      const [detail, nextInterviews, nextNotes] = await Promise.all([
        requestJson(`/api/recruiter/applications/${encodeURIComponent(application.id)}`),
        requestJson(`/api/recruiter/applications/${encodeURIComponent(application.id)}/interviews`),
        requestJson(`/api/recruiter/applications/${encodeURIComponent(application.id)}/notes`),
      ]);
      setSelected(detail);
      setInterviews(nextInterviews);
      setNotes(nextNotes);
    } catch (requestError) {
      setError(requestError.message || 'Could not load applicant details.');
    }
  }

  async function updateStatus(status) {
    if (!selected) return;
    try {
      await requestJson(`/api/recruiter/applications/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      });
      setApplications((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
      setSelected((current) => ({ ...current, status }));
    } catch (requestError) {
      setError(requestError.message || 'Could not update applicant stage.');
    }
  }

  async function addNote(event) {
    event.preventDefault();
    try {
      const saved = await requestJson(`/api/recruiter/applications/${encodeURIComponent(selected.id)}/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note }),
      });
      setNotes((current) => [saved, ...current]);
      setNote('');
    } catch (requestError) {
      setError(requestError.message || 'Could not add note.');
    }
  }

  async function schedule(event) {
    event.preventDefault();
    try {
      const saved = await requestJson(`/api/recruiter/applications/${encodeURIComponent(selected.id)}/interviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(interview),
      });
      setInterviews((current) => [saved, ...current]);
      setInterview({ scheduledAt: '', interviewer: recruiter?.name || '', location: '', notes: '' });
    } catch (requestError) {
      setError(requestError.message || 'Could not schedule interview.');
    }
  }

  async function signOut() {
    await fetch('/api/recruiter/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.replace('/recruiter/login');
  }

  return <main className="staff-dashboard">
    <header className="staff-dashboard-header"><a className="staff-brand" href="/"><img src="/assets/logo-black.png" alt="" /><span>Menos iT Consult <small>Recruiter Portal</small></span></a><button type="button" className="staff-signout" onClick={signOut}>Sign out</button></header>
    <section className="staff-dashboard-content">
      <div className="staff-welcome"><div><p className="staff-eyebrow">RECRUITMENT WORKSPACE</p><h1>{recruiter ? `Hello, ${recruiter.name.split(' ')[0]}` : 'Recruiter workspace'}</h1><p>Review assigned applicants and manage interviews.</p></div><div className="staff-task-count"><strong>{applications.length}</strong><span>assigned applicants</span></div></div>
      {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
      {loading ? <div className="staff-empty">Loading applicants…</div> : <div className="staff-tools-columns">
        <section className="staff-tool-card"><h2>Assigned applicants</h2>{!applications.length ? <p className="staff-tool-muted">No applicants assigned yet.</p> : <div className="staff-tool-list">{applications.map((application) => <button type="button" className="staff-tool-card" key={application.id} onClick={() => openApplicant(application)}><div className="staff-tool-card-heading"><h3>{application.name}</h3><span className={`staff-status staff-status--${application.status}`}>{application.status}</span></div><p>{application.postingTitle} · {application.email}</p></button>)}</div>}</section>
        {selected ? <section className="staff-tool-card"><h2>{selected.name}</h2><p>{selected.postingTitle} · {selected.email} · {selected.phone || 'No phone'}</p><label className="staff-status-control">Stage<select value={selected.status} onChange={(event) => updateStatus(event.target.value)}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option></select></label><p className="staff-pre-wrap">{selected.coverLetter || 'No cover letter provided.'}</p>{selected.hasResume && <a className="staff-tool-button" href={`/api/recruiter/applications/${encodeURIComponent(selected.id)}/resume`} target="_blank" rel="noreferrer">Open resume</a>}<h3>Interview schedule</h3>{interviews.map((item) => <p key={item.id}><strong>{new Date(item.scheduledAt).toLocaleString()}</strong> · {item.location || 'Location not set'} · {item.interviewer}</p>)}<form className="staff-tool-form" onSubmit={schedule}><label>Date and time<input type="datetime-local" required value={interview.scheduledAt} onChange={(event) => setInterview({ ...interview, scheduledAt: event.target.value })} /></label><label>Interviewer<input value={interview.interviewer} onChange={(event) => setInterview({ ...interview, interviewer: event.target.value })} /></label><label>Location / meeting link<input value={interview.location} onChange={(event) => setInterview({ ...interview, location: event.target.value })} /></label><label>Notes<textarea rows={3} value={interview.notes} onChange={(event) => setInterview({ ...interview, notes: event.target.value })} /></label><button className="staff-tool-button">Schedule interview</button></form><h3>Recruiter notes</h3>{notes.map((item) => <article className="staff-comment" key={item.id}><div><strong>{item.author}</strong><time>{new Date(item.createdAt).toLocaleString()}</time></div><p>{item.note}</p></article>)}<form className="staff-tool-form" onSubmit={addNote}><label>Add note<textarea required maxLength={5000} rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label><button className="staff-tool-button">Add note</button></form></section> : <div className="staff-empty"><span>→</span><h2>Select an applicant</h2><p>Choose an assigned applicant to review their details.</p></div>}
      </div>}
    </section>
  </main>;
}
