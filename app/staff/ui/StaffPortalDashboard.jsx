'use client';

import { useCallback, useEffect, useState } from 'react';
import { StaffTaskTools } from './StaffTaskTools';
import StaffPasswordInput from './StaffPasswordInput';
import SidebarIcon from '../../components/SidebarIcon';

const TABS = [
  ['tasks', 'My tasks'],
  ['notifications', 'Notifications'],
  ['announcements', 'Announcements'],
  ['calendar', 'Calendar'],
  ['leave', 'Leave'],
  ['documents', 'Documents'],
  ['directory', 'Staff directory'],
  ['knowledge', 'Knowledge base'],
  ['requests', 'Requests'],
  ['goals', 'Goals & check-ins'],
  ['feedback', 'Feedback & polls'],
  ['profile', 'My profile'],
];

const TAB_ICONS = {
  tasks: 'tasks',
  notifications: 'announcements',
  announcements: 'announcements',
  calendar: 'interview',
  leave: 'checkins',
  documents: 'notes',
  directory: 'assigned',
  knowledge: 'learning',
  requests: 'notes',
  goals: 'scorecard',
  feedback: 'passed',
  profile: 'profile',
  team: 'assigned',
};

async function requestJson(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  if (response.status === 401) {
    window.location.replace('/staff/login');
    throw new Error('Your session has expired. Sign in again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function dateLabel(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function dateRange(item) {
  return item.startDate === item.endDate
    ? dateLabel(item.startDate)
    : `${dateLabel(item.startDate)} – ${dateLabel(item.endDate)}`;
}

function StaffTasks({ tasks, refresh }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [due, setDue] = useState('');
  const activeTimerTask = tasks.find((task) => task.timerStartedAt);
  const today = new Date().toISOString().slice(0, 10);
  const week = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const visibleTasks = tasks.filter((task) => {
    const matchesDue = !due ||
      (due === 'overdue' && task.dueDate && task.dueDate < today && task.status !== 'completed') ||
      (due === 'week' && task.dueDate && task.dueDate >= today && task.dueDate <= week && task.status !== 'completed') ||
      (due === 'none' && !task.dueDate);
    return matchesDue &&
      (!status || task.status === status) &&
      (!priority || task.priority === priority) &&
      `${task.title} ${task.description} ${task.category} ${task.assigneeName} ${task.ownerName}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const lanes = [
    ['pending', 'To do'],
    ['in_progress', 'In progress'],
    ['completed', 'Completed'],
  ];
  return (
    <>
      <div className="staff-filter-bar staff-portal-task-filters">
        <label>Search tasks<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Task, details, or category" /></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>
        <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">All priorities</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select></label>
        <label>Due date<select value={due} onChange={(event) => setDue(event.target.value)}><option value="">Any due date</option><option value="overdue">Overdue</option><option value="week">Due this week</option><option value="none">No due date</option></select></label>
      </div>
      {visibleTasks.length === 0 ? <EmptyPanel title="No matching tasks" text="Try changing your search or filters." /> : (
        <div className="staff-kanban-board">
      {lanes.map(([status, label]) => (
        <section className="staff-kanban-lane" key={status} aria-label={`${label} tasks`}>
          <div className="staff-kanban-heading"><h2>{label}</h2><span>{visibleTasks.filter((task) => task.status === status).length}</span></div>
          {visibleTasks.filter((task) => task.status === status).map((task) => (
        <article className={`staff-portal-task staff-portal-task--${task.status}`} key={task.id}>
          <div className="staff-portal-task-top">
            <span className={`staff-status staff-status--${task.status}`}>{task.status.replace('_', ' ')}</span>
            <span className="staff-task-due">Due {task.dueDate ? dateLabel(task.dueDate) : 'No due date'}</span>
          </div>
          <h2>{task.title}</h2>
          <div className="staff-task-meta">
            <span className={`staff-task-priority staff-task-priority--${task.priority}`}>{task.priority} priority</span>
            <span>{task.category}</span>
            {task.teamName && <span>Lead: {task.ownerName || 'Not set'}</span>}
          </div>
          <p>{task.description}</p>
          {task.teamName && <p className="staff-team-task-note">Assigned to team: {task.teamName}</p>}
          {task.dependency && <p className={task.dependency.status === 'completed' ? 'staff-dependency-done' : 'staff-dependency-blocked'}>
            Depends on: {task.dependency.title} ({task.dependency.status === 'completed' ? 'complete' : 'not complete'})
          </p>}
          {activeTimerTask && activeTimerTask.id !== task.id && (
            <p className="staff-tool-muted">Stop the timer on “{activeTimerTask.title}” before tracking another task.</p>
          )}
          <StaffTaskTools
            task={task}
            onRefresh={refresh}
            timerBlocked={Boolean(activeTimerTask && activeTimerTask.id !== task.id)}
            statusBlocked={Boolean(task.dependency && task.dependency.status !== 'completed')}
          />
        </article>
      ))}
        </section>
      ))}
        </div>
      )}
    </>
  );
}

function Announcements({ items }) {
  const [search, setSearch] = useState('');
  const visibleItems = items.filter((item) =>
    `${item.title} ${item.body} ${item.teamName}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <>
      <label className="staff-filter-search">Search announcements<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, message, or team" /></label>
      {!items.length ? <EmptyPanel title="No announcements" text="New staff announcements will appear here." /> : !visibleItems.length ? <EmptyPanel title="No matching announcements" text="Try another search." /> : (
      <div className="staff-tool-list">
      {visibleItems.map((item) => (
        <article className="staff-tool-card" key={item.id}>
          <div className="staff-tool-card-heading">
            <h2>{item.title}</h2>
            <time>{dateLabel(item.createdAt.slice(0, 10))}</time>
          </div>
          {item.teamName && <span className="staff-status staff-status--in_progress">{item.teamName}</span>}
          <p className="staff-pre-wrap">{item.body}</p>
        </article>
      ))}
      </div>
      )}
    </>
  );
}

function Calendar({ items }) {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = items.filter((item) => item.endDate >= today);
  if (!upcoming.length) return <EmptyPanel title="Nothing scheduled" text="Task deadlines, approved leave, and team events will appear here." />;
  return (
    <>
    <p className="staff-calendar-export"><a href="/api/staff/calendar/ics">Download calendar (.ics)</a> to import events and deadlines into Google Calendar, Outlook, or Apple Calendar.</p>
    <div className="staff-tool-list">
      {upcoming.map((item) => (
        <article className="staff-calendar-item" key={`${item.kind}-${item.id}`}>
          <div className="staff-calendar-date">{dateRange(item)}</div>
          <div className="staff-calendar-details">
            <span className={`staff-calendar-kind staff-calendar-kind--${item.kind}`}>{item.kind === 'event' ? 'Event' : item.kind === 'task' ? 'Deadline' : 'Leave'}</span>
            <h2>{item.title}</h2>
            {item.details && <p>{item.details}</p>}
            {item.teamName && <small>{item.teamName}</small>}
          </div>
        </article>
      ))}
    </div>
    </>
  );
}

function Notifications({ items, unreadCount, refresh }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function markRead(id = '') {
    setBusy(true);
    setError('');
    try {
      await requestJson('/api/staff/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { notificationId: id } : { markAll: true }),
      });
      await refresh();
    } catch (requestError) {
      setError(requestError.message || 'Could not update notifications.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="staff-tool-list">
      <div className="staff-card-heading">
        <h2>Notifications</h2>
        {unreadCount > 0 && <button className="staff-text-button" type="button" disabled={busy} onClick={() => markRead()}>Mark all read</button>}
      </div>
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      {!items.length ? <EmptyPanel title="You’re all caught up" text="New task assignments, comments, reminders, and updates will appear here." /> : items.map((item) => (
        <article className={`staff-notification${item.readAt ? '' : ' is-unread'}`} key={item.id}>
          <div>
            <p className="staff-notification-type">{item.type.replaceAll('_', ' ')}</p>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            <time>{new Date(item.createdAt).toLocaleString()}</time>
          </div>
          {!item.readAt && <button type="button" className="staff-text-button" disabled={busy} onClick={() => markRead(item.id)}>Mark read</button>}
        </article>
      ))}
    </section>
  );
}

function LeaveRequests({ requests, refresh }) {
  const [form, setForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestJson('/api/staff/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      setForm({ startDate: '', endDate: '', reason: '' });
      setNotice('Your leave request was submitted for approval.');
      await refresh();
    } catch (requestError) {
      setError(requestError.message || 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-tools-columns">
      <form className="staff-tool-card staff-tool-form" onSubmit={submit}>
        <h2>Request leave</h2>
        <label>Start date<input type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
        <label>End date<input type="date" required min={form.startDate || undefined} value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></label>
        <label>Reason<textarea required maxLength={2000} rows={4} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
        {error && <p className="staff-form-error" role="alert">{error}</p>}
        {notice && <p className="staff-form-success" role="status">{notice}</p>}
        <button className="staff-tool-button" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button>
      </form>
      <section className="staff-tool-card">
        <h2>My requests</h2>
        {!requests.length ? <p className="staff-tool-muted">You haven’t submitted any leave requests.</p> : (
          <div className="staff-tool-list">
            {requests.map((item) => (
              <article className="staff-leave-item" key={item.id}>
                <div><strong>{dateRange(item)}</strong><span className={`staff-status staff-status--${item.status}`}>{item.status}</span></div>
                <p>{item.reason}</p>
                {item.reviewNote && <small>Admin note: {item.reviewNote}</small>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Documents({ items }) {
  const [search, setSearch] = useState('');
  const visibleItems = items.filter((item) =>
    `${item.title} ${item.category} ${item.fileName}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <>
      <label className="staff-filter-search">Search documents<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, category, or file name" /></label>
      {!items.length ? <EmptyPanel title="No shared documents" text="Company policies and shared files will be available here." /> : !visibleItems.length ? <EmptyPanel title="No matching documents" text="Try another search." /> : (
      <div className="staff-tool-list">
      {visibleItems.map((item) => (
        <article className="staff-document-item" key={item.id}>
          <div><span className="staff-document-icon">PDF</span><div><h2>{item.title}</h2><p>{item.category} · {item.fileName} · {(item.byteSize / 1024).toFixed(0)} KB</p></div></div>
          <a className="staff-tool-button" href={`/api/staff/documents/${encodeURIComponent(item.id)}`}>Download</a>
        </article>
      ))}
      </div>
      )}
    </>
  );
}

function StaffDirectory({ items }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visible = items.filter((person) =>
    `${person.name} ${person.email} ${person.teams.join(' ')} ${person.skills.join(' ')}`.toLowerCase().includes(query)
  );
  return (
    <>
      <label className="staff-filter-search">Search staff<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, team, or skill" /></label>
      {!visible.length ? <EmptyPanel title="No staff found" text="Try a different search." /> : (
        <div className="staff-directory-grid">
          {visible.map((person) => (
            <article className="staff-tool-card" key={person.id}>
              <div className="staff-tool-card-heading"><h2>{person.name}</h2><span>{person.role === 'team_lead' ? 'Team lead' : 'Staff'}</span></div>
              <p>{person.teams.join(', ') || 'No team assigned'}</p>
              <a href={`mailto:${encodeURIComponent(person.email)}`}>{person.email}</a>
              {person.phone && <a href={`tel:${encodeURIComponent(person.phone)}`}>{person.phone}</a>}
              {!!person.skills.length && <p className="staff-skill-list">{person.skills.map((skill) => <span key={skill}>{skill}</span>)}</p>}
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function KnowledgeBase({ items }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visible = items.filter((article) =>
    `${article.title} ${article.category} ${article.content}`.toLowerCase().includes(query)
  );
  return (
    <>
      <label className="staff-filter-search">Search knowledge base<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Article, category, or content" /></label>
      {!visible.length ? <EmptyPanel title="No articles found" text="Try a different search. Published guides will appear here." /> : (
        <div className="staff-tool-list">
          {visible.map((article) => (
            <details className="staff-tool-card staff-knowledge-article" key={article.id}>
              <summary><span className="staff-knowledge-category">{article.category}</span><strong>{article.title}</strong><small>Updated {dateLabel(article.updatedAt.slice(0, 10))} · v{article.version}</small></summary>
              <p className="staff-pre-wrap">{article.content}</p>
            </details>
          ))}
        </div>
      )}
    </>
  );
}

function StaffRequests({ items, refresh }) {
  const [form, setForm] = useState({ requestType: 'expense', title: '', details: '', amount: '', currency: 'GHS' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await requestJson('/api/staff/requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      setForm({ requestType: form.requestType, title: '', details: '', amount: '', currency: 'GHS' });
      setNotice('Request submitted for review.');
      await refresh();
    } catch (requestError) {
      setError(requestError.message || 'Could not submit the request.');
    } finally { setBusy(false); }
  }
  return (
    <div className="staff-tools-columns">
      <form className="staff-tool-card staff-tool-form" onSubmit={submit}>
        <h2>Submit a request</h2>
        <label>Request type<select value={form.requestType} onChange={(event) => setForm({ ...form, requestType: event.target.value })}><option value="expense">Expense / reimbursement</option><option value="equipment">Equipment</option></select></label>
        <label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        {form.requestType === 'expense' && <div className="staff-request-amount"><label>Amount<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label><label>Currency<input required maxLength={3} value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} /></label></div>}
        <label>Details<textarea required maxLength={3000} rows={4} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></label>
        {error && <p className="staff-form-error" role="alert">{error}</p>}
        {notice && <p className="staff-form-success" role="status">{notice}</p>}
        <button className="staff-tool-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit for approval'}</button>
      </form>
      <section className="staff-tool-card"><h2>My requests</h2>{!items.length ? <p className="staff-tool-muted">No requests submitted yet.</p> : <div className="staff-tool-list">{items.map((item) => <article className="staff-request-row" key={item.id}><div className="staff-tool-card-heading"><h3>{item.title}</h3><span className={`staff-status staff-status--${item.status}`}>{item.status}</span></div><p>{item.requestType} {item.amount != null ? `· ${item.currency} ${item.amount.toFixed(2)}` : ''}</p><p>{item.details}</p>{item.reviewerNote && <small>Admin note: {item.reviewerNote}</small>}</article>)}</div>}</section>
    </div>
  );
}

function StaffGoals({ items, refresh, staffId }) {
  const [form, setForm] = useState({ title: '', details: '', dueDate: '' });
  const [errors, setErrors] = useState({});
  async function addGoal(event) {
    event.preventDefault(); setErrors({});
    try {
      await requestJson('/api/staff/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setForm({ title: '', details: '', dueDate: '' }); await refresh();
    } catch (error) { setErrors({ create: error.message || 'Could not add goal.' }); }
  }
  async function changeStatus(goal, status) {
    try {
      await requestJson(`/api/staff/goals/${encodeURIComponent(goal.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      await refresh();
    } catch (error) { setErrors({ update: error.message || 'Could not update goal.' }); }
  }
  async function addCheckin(event, goal) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      await requestJson(`/api/staff/goals/${encodeURIComponent(goal.id)}/checkins`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: formData.get('note'), progress: Number(formData.get('progress')) }),
      });
      event.currentTarget.reset(); await refresh();
    } catch (error) { setErrors({ update: error.message || 'Could not record progress.' }); }
  }
  return (
    <div className="staff-tools-columns">
      <form className="staff-tool-card staff-tool-form" onSubmit={addGoal}><h2>Set a development goal</h2><label>Goal<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label>Details<textarea maxLength={2000} rows={3} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></label><label>Target date<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>{errors.create && <p className="staff-form-error">{errors.create}</p>}<button className="staff-tool-button">Add goal</button></form>
      <section className="staff-tool-card"><h2>Goals & check-ins</h2>{errors.update && <p className="staff-form-error">{errors.update}</p>}{!items.length ? <p className="staff-tool-muted">Create a goal to start tracking growth.</p> : <div className="staff-tool-list">{items.map((goal) => { const ownGoal = goal.staffId === staffId; return <article className="staff-goal-card" key={goal.id}><div className="staff-tool-card-heading"><div><h3>{goal.title}</h3>{goal.staffName && <small>{ownGoal ? 'My goal' : goal.staffName}</small>}</div>{ownGoal ? <select aria-label={`Status for ${goal.title}`} value={goal.status} onChange={(event) => changeStatus(goal, event.target.value)}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select> : <span className={`staff-status staff-status--${goal.status}`}>{goal.status}</span>}</div>{goal.dueDate && <p>Target: {dateLabel(goal.dueDate)}</p>}{goal.details && <p>{goal.details}</p>}{goal.checkins?.map((checkin) => <p className="staff-goal-checkin" key={checkin.id}><strong>{checkin.progress}%</strong> {checkin.note}</p>)}{ownGoal && <form className="staff-goal-checkin-form" onSubmit={(event) => addCheckin(event, goal)}><label>Progress update<input name="note" required maxLength={2000} placeholder="What changed since the last check-in?" /></label><label>Progress %<input name="progress" type="number" min="0" max="100" defaultValue="0" required /></label><button className="staff-tool-button">Check in</button></form>}</article>; })}</div>}</section>
    </div>
  );
}

function StaffFeedback({ polls, feedback, refresh }) {
  const [suggestion, setSuggestion] = useState({ message: '', anonymous: false });
  const [kudos, setKudos] = useState({ recipientId: '', message: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function vote(poll, optionIndex) {
    try {
      await requestJson(`/api/staff/polls/${encodeURIComponent(poll.id)}/vote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ optionIndex }) });
      setError('');
      setNotice('Your vote has been recorded.');
      await refresh();
    } catch (voteError) { setError(voteError.message || 'Could not record your vote.'); }
  }
  async function submit(event, body) {
    event.preventDefault(); setError(''); setNotice('');
    try {
      await requestJson('/api/staff/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (body.feedbackType === 'suggestion') setSuggestion({ message: '', anonymous: false });
      else setKudos({ recipientId: '', message: '' });
      setNotice(body.feedbackType === 'suggestion' ? 'Suggestion submitted.' : 'Recognition sent.');
      await refresh();
    } catch (submitError) { setError(submitError.message || 'Could not send feedback.'); }
  }
  return (
    <div className="staff-tools-columns">
      <section className="staff-tool-card"><h2>Quick polls</h2>{!polls.length ? <p className="staff-tool-muted">There are no open polls right now.</p> : <div className="staff-tool-list">{polls.map((poll) => <article className="staff-poll-card" key={poll.id}><h3>{poll.question}</h3>{poll.votedOption == null ? poll.options.map((option, index) => <button className="staff-poll-option" type="button" key={option} onClick={() => vote(poll, index)}>{option}</button>) : poll.options.map((option, index) => <div className="staff-poll-result" key={option}><span>{option}</span><strong>{poll.results[index] || 0}</strong></div>)}</article>)}</div>}</section>
      <form className="staff-tool-card staff-tool-form" onSubmit={(event) => submit(event, { ...suggestion, feedbackType: 'suggestion' })}><h2>Share a suggestion</h2><label>Suggestion<textarea required maxLength={2000} rows={4} value={suggestion.message} onChange={(event) => setSuggestion({ ...suggestion, message: event.target.value })} /></label><label className="staff-checkbox-label"><input type="checkbox" checked={suggestion.anonymous} onChange={(event) => setSuggestion({ ...suggestion, anonymous: event.target.checked })} /> Send anonymously</label><button className="staff-tool-button">Send suggestion</button></form>
      <form className="staff-tool-card staff-tool-form" onSubmit={(event) => submit(event, { ...kudos, feedbackType: 'kudos' })}><h2>Give a teammate kudos</h2><label>Recognize<select required value={kudos.recipientId} onChange={(event) => setKudos({ ...kudos, recipientId: event.target.value })}><option value="">Choose staff member</option>{feedback.directory.filter((person) => person.id !== '').map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label><label>Message<textarea required maxLength={2000} rows={3} value={kudos.message} onChange={(event) => setKudos({ ...kudos, message: event.target.value })} /></label><button className="staff-tool-button">Send kudos</button></form>
      <section className="staff-tool-card"><h2>Recent kudos</h2>{!feedback.kudos.length ? <p className="staff-tool-muted">No kudos yet.</p> : feedback.kudos.slice(0, 30).map((item) => <article className="staff-kudos-card" key={item.id}><strong>{item.staffName} recognized {item.recipientName}</strong><p>{item.message}</p><time>{new Date(item.createdAt).toLocaleDateString()}</time></article>)}</section>
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      {notice && <p className="staff-form-success" role="status">{notice}</p>}
    </div>
  );
}

function TeamLeadTools({ data, refresh }) {
  const [form, setForm] = useState({ teamId: data.teams[0]?.id || '', title: '', description: '', category: 'General', priority: 'normal', dueDate: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function createTask(event) {
    event.preventDefault(); setError(''); setNotice('');
    try {
      const result = await requestJson('/api/staff/team-management', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setForm({ ...form, title: '', description: '', dueDate: '' }); await refresh();
      setNotice(result.emailErrors
        ? `${result.emailErrors} notification email${result.emailErrors === 1 ? '' : 's'} failed and will be retried automatically.`
        : `Task assigned. ${result.emailsSent} notification email${result.emailsSent === 1 ? '' : 's'} sent.`);
    } catch (saveError) { setError(saveError.message || 'Could not create the task.'); }
  }
  async function changeStatus(task, status) {
    setError('');
    try {
      await requestJson(`/api/staff/team-management/tasks/${encodeURIComponent(task.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      await refresh();
    } catch (saveError) { setError(saveError.message || 'Could not update the task.'); }
  }
  return (
    <div className="staff-tools-columns">
      <form className="staff-tool-card staff-tool-form" onSubmit={createTask}><h2>Assign work to your team</h2><label>Team<select value={form.teamId} onChange={(event) => setForm({ ...form, teamId: event.target.value })}>{data.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label>Instructions<textarea required maxLength={4000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Category<input maxLength={80} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label><label>Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label><label>Due date<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>{error && <p className="staff-form-error" role="alert">{error}</p>}{notice && <p className="staff-form-success" role="status">{notice}</p>}<button className="staff-tool-button">Create team task</button></form>
      <section className="staff-tool-card"><h2>Team task board</h2>{!data.tasks.length ? <p className="staff-tool-muted">No tasks are assigned to your teams.</p> : <div className="staff-tool-list">{data.tasks.map((task) => { const statusBlocked = Boolean(task.dependency && task.dependency.status !== 'completed'); return <article className="staff-team-lead-task" key={task.id}><div className="staff-tool-card-heading"><h3>{task.title}</h3><select aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => changeStatus(task, event.target.value)}><option value="pending">To do</option><option value="in_progress" disabled={statusBlocked}>In progress</option><option value="completed" disabled={statusBlocked}>Completed</option></select></div><p>{task.priority} priority · {task.dueDate ? dateLabel(task.dueDate) : 'No due date'}</p>{task.dependency && <p className={statusBlocked ? 'staff-dependency-blocked' : 'staff-dependency-done'}>Depends on: {task.dependency.title} ({statusBlocked ? 'not complete' : 'complete'})</p>}<p>{task.description}</p></article>; })}</div>}</section>
    </div>
  );
}

function Profile({ profile, refresh }) {
  const [form, setForm] = useState({ name: profile.name, phone: profile.phone || '', skills: (profile.skills || []).join(', ') });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setForm({ name: profile.name, phone: profile.phone || '', skills: (profile.skills || []).join(', ') });
  }, [profile]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy('profile');
    setError('');
    setNotice('');
    try {
      await requestJson('/api/staff/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          skills: form.skills.split(',').map((skill) => skill.trim()).filter(Boolean),
        }),
      });
      setNotice('Profile updated.');
      await refresh();
    } catch (requestError) {
      setError(requestError.message || 'Could not update your profile.');
    } finally {
      setBusy('');
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy('password');
    setError('');
    setNotice('');
    try {
      await requestJson('/api/staff/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setNotice('Password changed.');
    } catch (requestError) {
      setError(requestError.message || 'Could not change your password.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="staff-tools-columns">
      {(error || notice) && (
        <div className="staff-profile-feedback">
          {error && <p className="staff-form-error" role="alert">{error}</p>}
          {notice && <p className="staff-form-success" role="status">{notice}</p>}
        </div>
      )}
      <form className="staff-tool-card staff-tool-form" onSubmit={saveProfile}>
        <h2>Personal details</h2>
        <label>Name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Email<input readOnly value={profile.email} /></label>
        <label>Phone<input maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Skills <span className="staff-optional">(comma-separated, up to 20)</span><input maxLength={1200} value={form.skills} onChange={(event) => setForm({ ...form, skills: event.target.value })} placeholder="Project management, UX design" /></label>
        <label>Teams<input readOnly value={profile.teams?.join(', ') || 'Not assigned'} /></label>
        <button className="staff-tool-button" type="submit" disabled={busy === 'profile'}>{busy === 'profile' ? 'Saving…' : 'Save profile'}</button>
      </form>
      <form className="staff-tool-card staff-tool-form" onSubmit={changePassword}>
        <h2>Change password</h2>
        <label>Current password<StaffPasswordInput autoComplete="current-password" required value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} /></label>
        <label>New password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} /></label>
        <label>Confirm new password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} /></label>
        <button className="staff-tool-button" type="submit" disabled={busy === 'password'}>{busy === 'password' ? 'Changing…' : 'Change password'}</button>
      </form>
    </div>
  );
}

function EmptyPanel({ title, text }) {
  return <div className="staff-empty"><span>✓</span><h2>{title}</h2><p>{text}</p></div>;
}

export default function StaffPortalDashboard() {
  const [tab, setTab] = useState('tasks');
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [profile, setProfile] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [requests, setRequests] = useState([]);
  const [goals, setGoals] = useState([]);
  const [polls, setPolls] = useState([]);
  const [feedback, setFeedback] = useState({ kudos: [], directory: [] });
  const [teamLeadData, setTeamLeadData] = useState({ teams: [], tasks: [] });
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const nextProfile = await requestJson('/api/staff/profile');
      const [nextTasks, nextAnnouncements, nextCalendar, nextLeave, nextDocuments, nextNotifications, nextDirectory, nextKnowledge, nextRequests, nextGoals, nextPolls, nextFeedback] = await Promise.all([
        requestJson('/api/staff/tasks'),
        requestJson('/api/staff/announcements'),
        requestJson('/api/staff/calendar'),
        requestJson('/api/staff/leave'),
        requestJson('/api/staff/documents'),
        requestJson('/api/staff/notifications'),
        requestJson('/api/staff/directory'),
        requestJson('/api/staff/knowledge'),
        requestJson('/api/staff/requests'),
        requestJson('/api/staff/goals'),
        requestJson('/api/staff/polls'),
        requestJson('/api/staff/feedback'),
      ]);
      const nextTeamLead = nextProfile.role === 'team_lead' && nextProfile.teams.length
        ? await requestJson('/api/staff/team-management')
        : { teams: [], tasks: [] };
      setProfile(nextProfile);
      setTasks(nextTasks);
      setAnnouncements(nextAnnouncements);
      setCalendar(nextCalendar);
      setLeaveRequests(nextLeave);
      setDocuments(nextDocuments);
      setNotifications(nextNotifications.notifications);
      setUnreadNotifications(nextNotifications.unreadCount);
      setDirectory(nextDirectory);
      setKnowledge(nextKnowledge);
      setRequests(nextRequests);
      setGoals(nextGoals);
      setPolls(nextPolls);
      setFeedback(nextFeedback);
      setTeamLeadData(nextTeamLead);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the staff portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    setDarkMode(window.localStorage.getItem('menosit-theme') === 'dark');
  }, []);

  useEffect(() => {
    document.documentElement.dataset.staffTheme = darkMode ? 'dark' : 'light';
    window.localStorage.setItem('menosit-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  async function signOut() {
    try {
      const response = await fetch('/api/staff/auth/logout', { method: 'POST', credentials: 'same-origin' });
      if (!response.ok) throw new Error('Could not sign out. Please try again.');
      window.location.replace('/staff/login');
    } catch (requestError) {
      setError(requestError.message || 'Could not sign out.');
    }
  }

  const outstanding = tasks.filter((task) => task.status !== 'completed').length;
  const tabs = profile?.role === 'team_lead' && teamLeadData.teams.length
    ? [...TABS, ['team', 'Team tools']]
    : TABS;
  const selectedTab = tabs.find(([id]) => id === tab)?.[1] || 'My tasks';

  return (
    <main className="staff-dashboard">
      <header className="staff-dashboard-header">
        <a className="staff-brand" href="/" aria-label="Menos iT Consult staff portal">
          <img src="/assets/logo-black.png" alt="" />
          <span>Menos iT Consult <small>Staff Portal</small></span>
        </a>
        <button
          type="button"
          className={`staff-menu-toggle${menuOpen ? ' is-open' : ''}`}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="staff-portal-navigation"
          onClick={() => setMenuOpen((current) => !current)}
        >
          <span aria-hidden="true"><i /><i /><i /></span>
        </button>
        <button type="button" className="staff-signout" onClick={signOut}>Sign out</button>
        <button type="button" className="staff-signout" onClick={() => setDarkMode((current) => !current)} aria-label={darkMode ? 'Use light theme' : 'Use dark theme'}>{darkMode ? 'Light' : 'Dark'}</button>
      </header>
      {menuOpen && <button type="button" className="staff-sidebar-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <div className="staff-dashboard-layout">
        <aside id="staff-portal-navigation" className={`staff-sidebar${menuOpen ? ' is-open' : ''}`}>
          <p className="staff-sidebar-heading">Workspace</p>
          <nav className="staff-tool-nav" aria-label="Staff portal tools">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? 'is-active' : ''}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => {
                  setTab(id);
                  setMenuOpen(false);
                }}
              >
                <span className="staff-nav-icon"><SidebarIcon name={TAB_ICONS[id] || 'dashboard'} /></span>
                <span>{label}</span>
                {id === 'notifications' && unreadNotifications > 0 && <span className="staff-nav-badge">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
              </button>
            ))}
          </nav>
        </aside>
        <section className="staff-dashboard-content">
          <div className="staff-welcome">
            <div>
              <p className="staff-eyebrow">YOUR WORKSPACE</p>
              <h1>{profile ? `Hello, ${profile.name.split(' ')[0]}` : 'Staff workspace'}</h1>
              <p>{profile?.teams?.length ? `Team: ${profile.teams.join(', ')}` : 'Your tasks, team updates, and company tools.'}</p>
            </div>
            <div className="staff-task-count"><strong>{outstanding}</strong><span>open {outstanding === 1 ? 'task' : 'tasks'}</span></div>
          </div>
          {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
          {loading ? <div className="staff-empty">Loading your workspace…</div> : !profile ? (
            <EmptyPanel title="Portal unavailable" text="We couldn’t load your staff profile. Reload the page or contact your administrator." />
          ) : (
            <section className="staff-tool-panel" aria-label={selectedTab}>
              {tab === 'tasks' && (tasks.length ? <StaffTasks tasks={tasks} refresh={load} /> : <EmptyPanel title="You’re all caught up" text="New assignments from your administrator will appear here." />)}
              {tab === 'notifications' && <Notifications items={notifications} unreadCount={unreadNotifications} refresh={load} />}
              {tab === 'announcements' && <Announcements items={announcements} />}
              {tab === 'calendar' && <Calendar items={calendar} />}
              {tab === 'leave' && <LeaveRequests requests={leaveRequests} refresh={load} />}
              {tab === 'documents' && <Documents items={documents} />}
              {tab === 'directory' && <StaffDirectory items={directory} />}
              {tab === 'knowledge' && <KnowledgeBase items={knowledge} />}
              {tab === 'requests' && <StaffRequests items={requests} refresh={load} />}
              {tab === 'goals' && <StaffGoals items={goals} refresh={load} staffId={profile.id} />}
              {tab === 'feedback' && <StaffFeedback polls={polls} feedback={feedback} refresh={load} />}
              {tab === 'team' && profile.role === 'team_lead' && teamLeadData.teams.length > 0 && <TeamLeadTools data={teamLeadData} refresh={load} />}
              {tab === 'profile' && <Profile profile={profile} refresh={load} />}
            </section>
          )}
        </section>
      </div>
    </main>
  );
}
