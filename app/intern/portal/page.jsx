'use client';

import { useEffect, useState } from 'react';

async function readJson(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) window.location.replace('/intern/login');
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export default function InternPortalPage() {
  const [intern, setIntern] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [learningPlans, setLearningPlans] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [tab, setTab] = useState('tasks');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [session, taskItems, announcementItems] = await Promise.all([
        readJson('/api/intern/me'),
        readJson('/api/intern/tasks'),
        readJson('/api/intern/announcements'),
      ]);
      setIntern(session.intern);
      setTasks(taskItems);
      setAnnouncements(announcementItems);
      setLearningPlans(await readJson('/api/intern/learning').catch(() => []));
      setCheckins(await readJson('/api/intern/checkins').catch(() => []));
    } catch (requestError) {
      setError(requestError.message || 'Could not load the intern portal.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function updateStatus(task, status) {
    setError('');
    try {
      await readJson(`/api/intern/tasks/${encodeURIComponent(task.id)}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      });
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not update the task.');
    }
  }

  async function signOut() {
    await fetch('/api/intern/auth/logout', { method: 'POST', credentials: 'same-origin' });
    window.location.replace('/intern/login');
  }

  return <main className="staff-dashboard">
    <header className="staff-dashboard-header">
      <a className="staff-brand" href="/"><img src="/assets/logo-black.png" alt="" /><span>Menos iT Consult <small>Intern Portal</small></span></a>
      <button type="button" className="staff-signout" onClick={signOut}>Sign out</button>
    </header>
    <div className="staff-dashboard-layout">
      <aside className="staff-sidebar">
        <p className="staff-sidebar-heading">My workspace</p>
        <nav className="staff-tool-nav" aria-label="Intern portal">
          <button type="button" className={tab === 'tasks' ? 'is-active' : ''} onClick={() => setTab('tasks')}>My assignments</button>
          <button type="button" className={tab === 'announcements' ? 'is-active' : ''} onClick={() => setTab('announcements')}>Announcements</button>
          <button type="button" className={tab === 'learning' ? 'is-active' : ''} onClick={() => setTab('learning')}>Learning plan</button>
          <button type="button" className={tab === 'checkins' ? 'is-active' : ''} onClick={() => setTab('checkins')}>Check-ins</button>
          <button type="button" className={tab === 'profile' ? 'is-active' : ''} onClick={() => setTab('profile')}>My profile</button>
        </nav>
      </aside>
      <section className="staff-dashboard-content">
        <div className="staff-welcome"><div><p className="staff-eyebrow">INTERN WORKSPACE</p><h1>{intern ? `Hello, ${intern.name.split(' ')[0]}` : 'Intern workspace'}</h1><p>{intern?.department || 'Assignments, updates, and programme information.'}</p></div><div className="staff-task-count"><strong>{tasks.filter((task) => task.status !== 'completed').length}</strong><span>open assignments</span></div></div>
        {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
        {loading ? <div className="staff-empty">Loading your workspace…</div> : <section className="staff-tool-panel">
          {tab === 'tasks' && (!tasks.length ? <div className="staff-empty"><span>✓</span><h2>You are all caught up</h2><p>New assignments will appear here.</p></div> : <div className="staff-tool-list">{tasks.map((task) => <article className="staff-tool-card" key={task.id}><div className="staff-tool-card-heading"><h2>{task.title}</h2><span className={`staff-status staff-status--${task.status}`}>{task.status.replace('_', ' ')}</span></div><p>{task.description}</p><p>{task.dueDate ? `Due ${new Date(`${task.dueDate}T00:00:00`).toLocaleDateString()}` : 'No due date'}</p><label className="staff-status-control">Update status<select value={task.status} onChange={(event) => updateStatus(task, event.target.value)}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label></article>)}</div>)}
          {tab === 'announcements' && (!announcements.length ? <div className="staff-empty"><span>✓</span><h2>No announcements</h2><p>Programme updates will appear here.</p></div> : <div className="staff-tool-list">{announcements.map((item) => <article className="staff-tool-card" key={item.id}><h2>{item.title}</h2><p className="staff-pre-wrap">{item.body}</p><small>{new Date(item.createdAt).toLocaleDateString()}</small></article>)}</div>)}
          {tab === 'learning' && (!learningPlans.length ? <div className="staff-empty"><span>✓</span><h2>No learning plan yet</h2><p>Your supervisor will add goals and milestones.</p></div> : <div className="staff-tool-list">{learningPlans.map((plan) => <article className="staff-tool-card" key={plan.id}><h2>{plan.title}</h2><p>{plan.objectives}</p><p>{plan.supervisorName ? `Supervisor: ${plan.supervisorName}` : 'Supervisor not assigned'}</p>{plan.milestones?.map((milestone) => <p key={milestone.id}>{milestone.completed ? '✓' : '○'} {milestone.title}{milestone.dueDate ? ` · ${milestone.dueDate}` : ''}</p>)}</article>)}</div>)}
          {tab === 'checkins' && (!checkins.length ? <div className="staff-empty"><span>✓</span><h2>No check-ins yet</h2><p>Attendance and supervisor feedback will appear here.</p></div> : <div className="staff-tool-list">{checkins.map((item) => <article className="staff-tool-card" key={item.id}><h2>{item.attendanceStatus}</h2><p>{item.note}</p><small>{new Date(item.checkedInAt).toLocaleString()}</small></article>)}</div>)}
          {tab === 'profile' && intern && <article className="staff-tool-card"><h2>My details</h2><p><strong>Name:</strong> {intern.name}</p><p><strong>Email:</strong> {intern.email}</p><p><strong>Department:</strong> {intern.department || 'Not set'}</p><p><strong>Phone:</strong> {intern.phone || 'Not set'}</p></article>}
        </section>}
      </section>
    </div>
  </main>;
}
