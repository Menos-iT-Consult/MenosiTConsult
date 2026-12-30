'use client';

import { useEffect, useState } from 'react';
import SidebarIcon from '../../components/SidebarIcon';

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
  const [scorecards, setScorecards] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [taskForm, setTaskForm] = useState({ title: '', description: '', dueAt: '', applicationId: '' });
  const [scorecard, setScorecard] = useState({ overallScore: 3, communicationScore: 3, technicalScore: 3, cultureScore: 3, recommendation: 'hold', feedback: '' });
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [notes, setNotes] = useState([]);
  const [note, setNote] = useState('');
  const [interview, setInterview] = useState({ scheduledAt: '', interviewer: '', location: '', notes: '' });
  const [notice, setNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [session, applicants, nextScorecards, nextTasks] = await Promise.all([
        requestJson('/api/recruiter/me'),
        requestJson('/api/recruiter/applications'),
        requestJson('/api/recruiter/scorecards').catch(() => []),
        requestJson('/api/recruiter/tasks').catch(() => []),
      ]);
      setRecruiter(session.recruiter);
      setApplications(applicants);
      setScorecards(nextScorecards);
      setTasks(nextTasks);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the recruiter portal.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const applicationId = new URLSearchParams(window.location.search).get('application');
    if (!applicationId || applications.length === 0) return;
    const application = applications.find((item) => item.id === applicationId);
    if (application) openApplicant(application);
  }, [applications]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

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
    setError('');
    setNotice('');
    try {
      const saved = await requestJson(`/api/recruiter/applications/${encodeURIComponent(selected.id)}/interviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(interview),
      });
      setInterviews((current) => [saved, ...current]);
      setInterview({ scheduledAt: '', interviewer: recruiter?.name || '', location: '', notes: '' });
      setNotice(saved.emailSent
        ? 'Interview scheduled and applicant notified by email.'
        : `Interview scheduled, but email failed: ${saved.emailError || 'Delivery failed.'}`);
    } catch (requestError) {
      setError(requestError.message || 'Could not schedule interview.');
    }
  }

  function downloadCsv() {
    const rows = [['Name', 'Email', 'Role', 'Stage', 'Submitted'], ...applications.map((application) => [
      application.name,
      application.email,
      application.postingTitle,
      application.status,
      application.submittedAt,
    ])];
    const csv = rows.map((row) => row.map((value) => `"${String(value || '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assigned-applicants.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function signOut() {
    await fetch('/api/recruiter/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.replace('/recruiter/login');
  }

  async function saveScorecard(event) {
    event.preventDefault();
    if (!selected) return;
    try {
      const saved = await requestJson('/api/recruiter/scorecards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: selected.id, ...scorecard }),
      });
      setScorecards((current) => [saved, ...current.filter((item) => item.applicationId !== selected.id)]);
      setNotice('Interview scorecard saved.');
    } catch (requestError) {
      setError(requestError.message || 'Could not save scorecard.');
    }
  }

  async function createTask(event) {
    event.preventDefault();
    try {
      const saved = await requestJson('/api/recruiter/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskForm),
      });
      setTasks((current) => [saved, ...current]);
      setTaskForm({ title: '', description: '', dueAt: '', applicationId: '' });
      setNotice('Recruiter task created.');
    } catch (requestError) {
      setError(requestError.message || 'Could not create task.');
    }
  }

  async function completeTask(task) {
    try {
      await requestJson(`/api/recruiter/tasks/${encodeURIComponent(task.id)}`, { method: 'PATCH' });
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completedAt: new Date().toISOString() } : item));
    } catch (requestError) {
      setError(requestError.message || 'Could not complete task.');
    }
  }

  return <main className="staff-dashboard recruiter-shell">
    <header className="staff-dashboard-header">
      <a className="staff-brand" href="/"><img src="/assets/logo-black.png" alt="" /><span>Menos iT Consult <small>Recruiter Portal</small></span></a>
      <button
        type="button"
        className={`staff-menu-toggle${menuOpen ? ' is-open' : ''}`}
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="recruiter-portal-navigation"
        onClick={() => setMenuOpen((current) => !current)}
      >
        <span aria-hidden="true"><i /><i /><i /></span>
      </button>
      <button type="button" className="staff-signout" onClick={signOut}>Sign out</button>
    </header>
    {menuOpen && <button type="button" className="staff-sidebar-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
    <div className="staff-dashboard-layout">
      <aside id="recruiter-portal-navigation" className={`staff-sidebar${menuOpen ? ' is-open' : ''}`}>
        <p className="staff-sidebar-heading">Recruitment</p>
        <nav className="staff-tool-nav" aria-label="Recruiter portal tools">
          <a href="/recruiter/portal" className="is-active" onClick={() => setMenuOpen(false)}>
            <span className="staff-nav-icon"><SidebarIcon name="assigned" /></span>
            <span>Assigned applicants</span>
            <span className="staff-nav-count">{applications.length}</span>
          </a>
          <a href="/recruiter/passed" onClick={() => setMenuOpen(false)}>
            <span className="staff-nav-icon"><SidebarIcon name="passed" /></span>
            <span>Passed applicants</span>
            <span className="staff-nav-count">{applications.filter((item) => item.status === 'passed').length}</span>
          </a>
          <a href="/recruiter/failed" onClick={() => setMenuOpen(false)}>
            <span className="staff-nav-icon"><SidebarIcon name="failed" /></span>
            <span>Failed applicants</span>
            <span className="staff-nav-count">{applications.filter((item) => item.status === 'failed').length}</span>
          </a>
          {selected && <button type="button" onClick={() => {
            document.getElementById('recruiter-applicant-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setMenuOpen(false);
          }}><span className="staff-nav-icon"><SidebarIcon name="applicant" /></span><span>Applicant detail</span></button>}
          {selected && <button type="button" onClick={() => {
            document.getElementById('recruiter-interviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setMenuOpen(false);
          }}><span className="staff-nav-icon"><SidebarIcon name="interview" /></span><span>Interview schedule</span></button>}
          {selected && <button type="button" onClick={() => {
            document.getElementById('recruiter-notes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setMenuOpen(false);
          }}><span className="staff-nav-icon"><SidebarIcon name="notes" /></span><span>Recruiter notes</span></button>}
          <button type="button" onClick={() => {
            document.getElementById('recruiter-scorecards')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setMenuOpen(false);
          }}><span className="staff-nav-icon"><SidebarIcon name="scorecard" /></span><span>Scorecards</span></button>
          <button type="button" onClick={() => {
            document.getElementById('recruiter-tasks')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setMenuOpen(false);
          }}><span className="staff-nav-icon"><SidebarIcon name="tasks" /></span><span>My tasks</span></button>
        </nav>
      </aside>
      <section className="staff-dashboard-content">
      <div className="staff-welcome"><div><p className="staff-eyebrow">RECRUITMENT WORKSPACE</p><h1>{recruiter ? `Hello, ${recruiter.name.split(' ')[0]}` : 'Recruiter workspace'}</h1><p>Review assigned applicants and manage interviews.</p></div><div className="staff-task-count"><strong>{applications.length}</strong><span>assigned applicants</span></div></div>
      {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
      {notice && <p className="staff-form-success staff-inline-error" role="status">{notice}</p>}
      {loading ? <div className="staff-empty">Loading applicants…</div> : <div className="recruiter-workspace-grid">
        <section id="recruiter-applicants" className="recruiter-applicant-list"><div className="recruiter-applicant-list-header"><h2>Assigned applicants</h2><div className="staff-filter-bar"><label>Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, or role" /></label><label>Stage<select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}><option value="">All stages</option><option value="new">New</option><option value="reviewing">Reviewing</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option><option value="passed">Passed interview</option><option value="failed">Failed interview</option></select></label><button type="button" className="staff-tool-button" onClick={downloadCsv}>Export CSV</button></div></div>{!applications.length ? <p className="staff-tool-muted">No applicants assigned yet.</p> : !applications.filter((application) => (!stageFilter || application.status === stageFilter) && `${application.name} ${application.email} ${application.postingTitle}`.toLowerCase().includes(search.trim().toLowerCase())).length ? <p className="staff-tool-muted">No applicants match these filters.</p> : <div className="staff-tool-list">{applications.filter((application) => (!stageFilter || application.status === stageFilter) && `${application.name} ${application.email} ${application.postingTitle}`.toLowerCase().includes(search.trim().toLowerCase())).map((application) => <button type="button" className={`recruiter-applicant-card${selected?.id === application.id ? ' is-selected' : ''}`} key={application.id} onClick={() => openApplicant(application)}><div className="staff-tool-card-heading"><h3>{application.name}</h3><span className={`staff-status staff-status--${application.status}`}>{application.status}</span></div><p>{application.postingTitle} · {application.email}</p></button>)}</div>}</section>
        {selected ? <section id="recruiter-applicant-detail" className="recruiter-detail-card"><div className="recruiter-detail-header"><div><p className="staff-eyebrow">APPLICATION PROFILE</p><h2>{selected.name}</h2><p>{selected.postingTitle} · {selected.email}</p></div><span className={`staff-status staff-status--${selected.status}`}>{selected.status}</span></div><div className="recruiter-detail-meta"><div><span>Application date</span><strong>{selected.submittedAt ? new Date(selected.submittedAt).toLocaleDateString() : 'Not available'}</strong></div><div><span>Role</span><strong>{selected.postingTitle}</strong></div><div><span>Phone</span><strong>{selected.phone || 'Not provided'}</strong></div></div><label className="staff-status-control">Stage<select value={selected.status} onChange={(event) => updateStatus(event.target.value)}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="shortlisted">Shortlisted</option><option value="rejected">Rejected</option><option value="passed" disabled={!interviews.length}>Passed interview</option><option value="failed" disabled={!interviews.length}>Failed interview</option></select></label><div className="recruiter-section"><h3>Cover letter</h3><p className="staff-pre-wrap">{selected.coverLetter || 'No cover letter provided.'}</p>{selected.resumeFilename && <p><strong>CV:</strong> {selected.resumeFilename}</p>}{selected.hasResume && <a className="staff-tool-button" href={`/api/recruiter/applications/${encodeURIComponent(selected.id)}/resume`} target="_blank" rel="noreferrer">Open / download CV</a>}</div><div className="recruiter-section"><h3 id="recruiter-interviews">Interview schedule</h3>{interviews.map((item) => <p key={item.id}><strong>{new Date(item.scheduledAt).toLocaleString()}</strong> · {item.location || 'Location not set'} · {item.interviewer}</p>)}<form className="staff-tool-form" onSubmit={schedule}><label>Date and time<input type="datetime-local" required value={interview.scheduledAt} onChange={(event) => setInterview({ ...interview, scheduledAt: event.target.value })} /></label><label>Interviewer<input value={interview.interviewer} onChange={(event) => setInterview({ ...interview, interviewer: event.target.value })} /></label><label>Location / meeting link<input value={interview.location} onChange={(event) => setInterview({ ...interview, location: event.target.value })} /></label><label>Notes<textarea rows={3} value={interview.notes} onChange={(event) => setInterview({ ...interview, notes: event.target.value })} /></label><button className="staff-tool-button">Schedule interview</button></form><h3 id="recruiter-notes">Recruiter notes</h3>{notes.map((item) => <article className="staff-comment" key={item.id}><div><strong>{item.author}</strong><time>{new Date(item.createdAt).toLocaleString()}</time></div><p>{item.note}</p></article>)}<form className="staff-tool-form" onSubmit={addNote}><label>Add note<textarea required maxLength={5000} rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>        <button className="staff-tool-button">Add note</button></form></div></section> : <div className="recruiter-detail-card staff-empty"><span>→</span><h2>Select an applicant</h2><p>Choose an assigned applicant to review their details.</p></div>}
      </div>}
      <div className="recruiter-two-column">
      <section id="recruiter-scorecards" className="recruiter-tool-card">
        <h2>Interview scorecards</h2>
        {selected ? <form className="staff-tool-form" onSubmit={saveScorecard}>
          <div className="staff-filter-bar">
            {[
              ['overallScore', 'Overall'],
              ['communicationScore', 'Communication'],
              ['technicalScore', 'Technical'],
              ['cultureScore', 'Culture'],
            ].map(([key, label]) => <label key={key}>{label}<select value={scorecard[key]} onChange={(event) => setScorecard({ ...scorecard, [key]: Number(event.target.value) })}>{[1,2,3,4,5].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>)}
          </div>
          <label>Recommendation<select value={scorecard.recommendation} onChange={(event) => setScorecard({ ...scorecard, recommendation: event.target.value })}><option value="strong_hire">Strong hire</option><option value="hire">Hire</option><option value="hold">Hold</option><option value="no_hire">No hire</option></select></label>
          <label>Feedback<textarea rows={4} maxLength={5000} value={scorecard.feedback} onChange={(event) => setScorecard({ ...scorecard, feedback: event.target.value })} /></label>
          <button className="staff-tool-button">Save scorecard</button>
        </form> : <p className="staff-tool-muted">Select an applicant to submit a scorecard.</p>}
        {!!scorecards.length && <div className="staff-tool-list">{scorecards.map((item) => <article className="staff-tool-card" key={item.id}><div className="staff-tool-card-heading"><h3>{item.recommendation.replace('_', ' ')}</h3><span>Overall {item.overallScore}/5</span></div><p>Communication {item.communicationScore}/5 · Technical {item.technicalScore}/5 · Culture {item.cultureScore}/5</p>{item.feedback && <p>{item.feedback}</p>}</article>)}</div>}
      </section>
      <section id="recruiter-tasks" className="recruiter-tool-card">
        <h2>Recruiter tasks</h2>
        <form className="staff-tool-form" onSubmit={createTask}>
          <label>Task<input required maxLength={160} value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} /></label>
          <label>Applicant<select value={taskForm.applicationId} onChange={(event) => setTaskForm({ ...taskForm, applicationId: event.target.value })}><option value="">General task</option>{applications.map((application) => <option key={application.id} value={application.id}>{application.name}</option>)}</select></label>
          <label>Due date/time<input type="datetime-local" value={taskForm.dueAt} onChange={(event) => setTaskForm({ ...taskForm, dueAt: event.target.value })} /></label>
          <label>Details<textarea maxLength={2000} rows={3} value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} /></label>
          <button className="staff-tool-button">Create task</button>
        </form>
        <div className="staff-tool-list">{tasks.map((task) => <article className="staff-tool-card" key={task.id}><div className="staff-tool-card-heading"><h3>{task.title}</h3>{task.completedAt ? <span>Completed</span> : <button type="button" className="staff-text-button" onClick={() => completeTask(task)}>Complete</button>}</div>{task.applicantName && <p>{task.applicantName}</p>}{task.dueAt && <p>Due {new Date(task.dueAt).toLocaleString()}</p>}{task.description && <p>{task.description}</p>}</article>)}</div>
      </section>
      </div>
      </section>
    </div>
  </main>;
}
