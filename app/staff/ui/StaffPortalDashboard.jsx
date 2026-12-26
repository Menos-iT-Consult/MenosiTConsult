'use client';

import { useCallback, useEffect, useState } from 'react';
import { StaffTaskTools } from './StaffTaskTools';
import StaffPasswordInput from './StaffPasswordInput';

const TABS = [
  ['tasks', 'My tasks'],
  ['notifications', 'Notifications'],
  ['announcements', 'Announcements'],
  ['calendar', 'Calendar'],
  ['leave', 'Leave'],
  ['documents', 'Documents'],
  ['profile', 'My profile'],
];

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
  return (
    <>
      <div className="staff-filter-bar staff-portal-task-filters">
        <label>Search tasks<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Task, details, or category" /></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>
        <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">All priorities</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select></label>
        <label>Due date<select value={due} onChange={(event) => setDue(event.target.value)}><option value="">Any due date</option><option value="overdue">Overdue</option><option value="week">Due this week</option><option value="none">No due date</option></select></label>
      </div>
      {visibleTasks.length === 0 ? <EmptyPanel title="No matching tasks" text="Try changing your search or filters." /> : (
        <div className="staff-portal-task-list">
      {visibleTasks.map((task) => (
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
          {activeTimerTask && activeTimerTask.id !== task.id && (
            <p className="staff-tool-muted">Stop the timer on “{activeTimerTask.title}” before tracking another task.</p>
          )}
          <StaffTaskTools
            task={task}
            onRefresh={refresh}
            timerBlocked={Boolean(activeTimerTask && activeTimerTask.id !== task.id)}
          />
        </article>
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

function Profile({ profile, refresh }) {
  const [form, setForm] = useState({ name: profile.name, phone: profile.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function saveProfile(event) {
    event.preventDefault();
    setBusy('profile');
    setError('');
    setNotice('');
    try {
      await requestJson('/api/staff/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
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
  const [profile, setProfile] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [nextProfile, nextTasks, nextAnnouncements, nextCalendar, nextLeave, nextDocuments, nextNotifications] = await Promise.all([
        requestJson('/api/staff/profile'),
        requestJson('/api/staff/tasks'),
        requestJson('/api/staff/announcements'),
        requestJson('/api/staff/calendar'),
        requestJson('/api/staff/leave'),
        requestJson('/api/staff/documents'),
        requestJson('/api/staff/notifications'),
      ]);
      setProfile(nextProfile);
      setTasks(nextTasks);
      setAnnouncements(nextAnnouncements);
      setCalendar(nextCalendar);
      setLeaveRequests(nextLeave);
      setDocuments(nextDocuments);
      setNotifications(nextNotifications.notifications);
      setUnreadNotifications(nextNotifications.unreadCount);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the staff portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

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
  const selectedTab = TABS.find(([id]) => id === tab)?.[1] || 'My tasks';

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
      </header>
      {menuOpen && <button type="button" className="staff-sidebar-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <div className="staff-dashboard-layout">
        <aside id="staff-portal-navigation" className={`staff-sidebar${menuOpen ? ' is-open' : ''}`}>
          <p className="staff-sidebar-heading">Workspace</p>
          <nav className="staff-tool-nav" aria-label="Staff portal tools">
            {TABS.map(([id, label]) => (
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
                {label}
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
              {tab === 'profile' && <Profile profile={profile} refresh={load} />}
            </section>
          )}
        </section>
      </div>
    </main>
  );
}
