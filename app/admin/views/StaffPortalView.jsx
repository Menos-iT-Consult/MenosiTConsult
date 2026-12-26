'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';
import { AdminTaskTools } from '../../staff/ui/StaffTaskTools';

const EMPTY_INVITE = { name: '', email: '' };
const EMPTY_TASK = { assignee: '', title: '', description: '', dueDate: '' };

function formatDate(value) {
  if (!value) return 'No due date';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

async function readJson(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || fallback);
  return data;
}

export default function StaffPortalView() {
  const [accounts, setAccounts] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState(EMPTY_INVITE);
  const [task, setTask] = useState(EMPTY_TASK);
  const [busy, setBusy] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const response = await apiFetch('/api/manage/staff');
      const data = await readJson(response, 'Could not load staff portal data.');
      setAccounts(data.accounts);
      setTasks(data.tasks);
      setTeams(data.teams);
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load staff portal data.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  async function inviteStaff(event) {
    event.preventDefault();
    setBusy('invite');
    try {
      const response = await apiFetch('/api/manage/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invite),
      });
      const data = await readJson(response, 'Could not create the invitation.');
      setInvite(EMPTY_INVITE);
      toast(
        data.emailSent
          ? `Invitation sent to ${data.account.email}.`
          : `Account created, but email was not sent: ${data.emailError || 'Email delivery failed.'}`,
        data.emailSent ? 'success' : 'error'
      );
      await loadData();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not create the invitation.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function resendInvitation(account) {
    setBusy(account.id);
    try {
      const response = await apiFetch(`/api/manage/staff/${encodeURIComponent(account.id)}/invitation`, { method: 'POST' });
      const data = await readJson(response, 'Could not resend the invitation.');
      toast(
        data.emailSent ? `Invitation resent to ${account.email}.` : `Email was not sent: ${data.emailError || 'Delivery failed.'}`,
        data.emailSent ? 'success' : 'error'
      );
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not resend the invitation.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function changeAccountStatus(account) {
    const status = account.status === 'active' ? 'disabled' : 'active';
    setBusy(account.id);
    try {
      const response = await apiFetch(`/api/manage/staff/${encodeURIComponent(account.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      await readJson(response, 'Could not update the staff account.');
      toast(`Account ${status === 'active' ? 'enabled' : 'disabled'}.`, 'success');
      await loadData();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update the staff account.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function assignTask(event) {
    event.preventDefault();
    setBusy('task');
    try {
      const response = await apiFetch('/api/manage/staff/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...task,
          staffId: task.assignee.startsWith('staff:') ? task.assignee.slice(6) : '',
          teamId: task.assignee.startsWith('team:') ? task.assignee.slice(5) : '',
        }),
      });
      const data = await readJson(response, 'Could not assign the task.');
      setTask((current) => ({ ...EMPTY_TASK, assignee: current.assignee }));
      toast(
        data.emailSent
          ? `Task assigned and emailed to ${data.emailsSent} staff member${data.emailsSent === 1 ? '' : 's'}.`
          : `Task assigned, but email was not sent to everyone: ${data.emailError || 'Email delivery failed.'}`,
        data.emailSent ? 'success' : 'error'
      );
      await loadData();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not assign the task.', 'error');
    } finally {
      setBusy('');
    }
  }

  const activeAccounts = accounts.filter((account) => account.status === 'active');
  const activeTeams = teams.filter((team) => team.members.some((member) => member.status === 'active'));

  return (
    <section className="staff-admin">
      <div className="staff-admin-heading">
        <div>
          <p className="staff-eyebrow">TEAM OPERATIONS</p>
          <h2>Staff portal</h2>
          <p>Invite staff by email, manage access, and assign work from one place.</p>
        </div>
        <a className="btn btn-secondary" href="https://staff.menositconsult.com" target="_blank" rel="noreferrer">Open staff portal ↗</a>
      </div>

      <nav className="staff-admin-tabs" aria-label="Staff management tools">
        {[
          ['overview', 'Overview'],
          ['teams', 'Teams'],
          ['announcements', 'Announcements'],
          ['leave', 'Leave requests'],
          ['documents', 'Shared documents'],
          ['calendar', 'Team calendar'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      {tab === 'overview' && <>
      <div className="staff-admin-grid">
        <form className="staff-admin-card" onSubmit={inviteStaff}>
          <h3>Invite a staff member</h3>
          <label>
            Full name
            <input required maxLength={120} value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} />
          </label>
          <label>
            Work email
            <input required type="email" maxLength={254} value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} />
          </label>
          <p className="staff-help">They will receive a one-time password setup link that expires after 7 days.</p>
          <button className="btn btn-primary" type="submit" disabled={busy === 'invite'}>{busy === 'invite' ? 'Sending invite…' : 'Send invitation'}</button>
        </form>

        <form className="staff-admin-card" onSubmit={assignTask}>
          <h3>Assign a task</h3>
          <label>
            Assign to
            <select required value={task.assignee} onChange={(event) => setTask({ ...task, assignee: event.target.value })}>
              <option value="">Choose staff member or team</option>
              <optgroup label="Staff">
                {activeAccounts.map((account) => <option key={account.id} value={`staff:${account.id}`}>{account.name} — {account.email}</option>)}
              </optgroup>
              <optgroup label="Teams">
                {activeTeams.map((team) => <option key={team.id} value={`team:${team.id}`}>{team.name} ({team.members.filter((member) => member.status === 'active').length} active)</option>)}
              </optgroup>
            </select>
          </label>
          <label>
            Task title
            <input required maxLength={160} value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} />
          </label>
          <label>
            Instructions
            <textarea required maxLength={4000} rows={4} value={task.description} onChange={(event) => setTask({ ...task, description: event.target.value })} />
          </label>
          <label>
            Due date <span className="staff-optional">(optional)</span>
            <input type="date" value={task.dueDate} onChange={(event) => setTask({ ...task, dueDate: event.target.value })} />
          </label>
          <button className="btn btn-primary" type="submit" disabled={!activeAccounts.length || busy === 'task'}>
            {busy === 'task' ? 'Assigning…' : 'Assign task & email staff'}
          </button>
          {!activeAccounts.length && <p className="staff-help">Activate a staff account before assigning a task.</p>}
        </form>
      </div>

      <section className="staff-admin-card">
        <div className="staff-card-heading">
          <h3>Staff accounts</h3>
          <span>{accounts.length} total</span>
        </div>
        {loading ? <p className="staff-help">Loading staff accounts…</p> : accounts.length === 0 ? (
          <p className="staff-help">No staff accounts yet. Send the first invitation above.</p>
        ) : (
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Tasks</th><th>Actions</th></tr></thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td><span className={`staff-status staff-status--${account.status}`}>{account.status}</span></td>
                    <td>{account.taskCount}</td>
                    <td className="staff-actions">
                      {account.status === 'pending' ? (
                        <button type="button" className="staff-text-button" disabled={busy === account.id} onClick={() => resendInvitation(account)}>Resend invite</button>
                      ) : (
                        <button type="button" className="staff-text-button" disabled={busy === account.id} onClick={() => changeAccountStatus(account)}>
                          {account.status === 'active' ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="staff-admin-card">
        <div className="staff-card-heading">
          <h3>Assigned tasks</h3>
          <span>{tasks.length} total</span>
        </div>
        {loading ? <p className="staff-help">Loading tasks…</p> : tasks.length === 0 ? (
          <p className="staff-help">Tasks you assign will appear here.</p>
        ) : (
          <div className="staff-task-list">
            {tasks.map((item) => (
              <article className="staff-task-row" key={item.id}>
                <div>
                  <h4>{item.title}</h4>
                  <p>{item.assigneeName || item.staffName} {item.staffEmail ? `· ${item.staffEmail}` : ''} · Due {formatDate(item.dueDate)}</p>
                  {item.timeSeconds > 0 && <p>Tracked time: {Math.floor(item.timeSeconds / 3600)}h {Math.floor((item.timeSeconds % 3600) / 60)}m</p>}
                  <p className="staff-task-description">{item.description}</p>
                </div>
                <span className={`staff-status staff-status--${item.status}`}>{item.status.replace('_', ' ')}</span>
                <AdminTaskTools task={item} onRefresh={loadData} />
              </article>
            ))}
          </div>
        )}
      </section>
      </>}
      {tab === 'teams' && <StaffTeamsPanel teams={teams} accounts={activeAccounts} refresh={loadData} />}
      {tab === 'announcements' && <StaffAnnouncementsPanel teams={teams} />}
      {tab === 'leave' && <StaffLeaveAdminPanel />}
      {tab === 'documents' && <StaffDocumentsAdminPanel />}
      {tab === 'calendar' && <StaffCalendarAdminPanel teams={teams} />}
    </section>
  );
}

function StaffTeamsPanel({ teams, accounts, refresh }) {
  const blank = { id: '', name: '', description: '', memberIds: [] };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  function toggleMember(id) {
    setForm((current) => ({
      ...current,
      memberIds: current.memberIds.includes(id)
        ? current.memberIds.filter((memberId) => memberId !== id)
        : [...current.memberIds, id],
    }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch(
        form.id ? `/api/manage/staff/teams/${encodeURIComponent(form.id)}` : '/api/manage/staff/teams',
        {
          method: form.id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        }
      );
      await readJson(response, 'Could not save the team.');
      toast(form.id ? 'Team updated.' : 'Team created.', 'success');
      setForm(blank);
      await refresh();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not save the team.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(team) {
    if (!window.confirm(`Delete the ${team.name} team?`)) return;
    try {
      const response = await apiFetch(`/api/manage/staff/teams/${encodeURIComponent(team.id)}`, { method: 'DELETE' });
      await readJson(response, 'Could not delete the team.');
      toast('Team deleted.', 'success');
      if (form.id === team.id) setForm(blank);
      await refresh();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete the team.', 'error');
    }
  }

  return (
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={save}>
        <h3>{form.id ? 'Edit team' : 'Create a team'}</h3>
        <label>Team name<input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Description<input maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <fieldset className="staff-member-picker">
          <legend>Active members</legend>
          {!accounts.length && <p className="staff-help">Activate staff accounts before adding members.</p>}
          {accounts.map((account) => (
            <label key={account.id}>
              <input type="checkbox" checked={form.memberIds.includes(account.id)} onChange={() => toggleMember(account.id)} />
              <span>{account.name}<small>{account.email}</small></span>
            </label>
          ))}
        </fieldset>
        <div className="staff-inline-buttons">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : form.id ? 'Save team' : 'Create team'}</button>
          {form.id && <button className="btn btn-secondary" type="button" onClick={() => setForm(blank)}>Cancel</button>}
        </div>
      </form>
      <section className="staff-admin-card">
        <div className="staff-card-heading"><h3>Teams</h3><span>{teams.length} total</span></div>
        {!teams.length ? <p className="staff-help">Create a team to group staff and assign team tasks.</p> : (
          <div className="staff-tool-list">
            {teams.map((team) => (
              <article className="staff-tool-card" key={team.id}>
                <div className="staff-tool-card-heading"><h4>{team.name}</h4><span>{team.memberCount} members</span></div>
                {team.description && <p>{team.description}</p>}
                <p className="staff-help">{team.members.map((member) => member.name).join(', ') || 'No members yet'}</p>
                <div className="staff-inline-buttons">
                  <button type="button" className="staff-text-button" onClick={() => setForm({
                    id: team.id,
                    name: team.name,
                    description: team.description,
                    memberIds: team.members.filter((member) => member.status === 'active').map((member) => member.id),
                  })}>Edit</button>
                  <button type="button" className="staff-text-button staff-danger-button" onClick={() => remove(team)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StaffAnnouncementsPanel({ teams }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', body: '', teamId: '', published: true });
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/announcements'), 'Could not load announcements.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load announcements.', 'error');
    }
  }

  useEffect(() => { load(); }, []);

  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await readJson(await apiFetch('/api/manage/staff/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      }), 'Could not publish announcement.');
      setForm({ title: '', body: '', teamId: '', published: true });
      toast('Announcement saved.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not publish announcement.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item) {
    try {
      await readJson(await apiFetch(`/api/manage/staff/announcements/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !item.published }),
      }), 'Could not update announcement.');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update announcement.', 'error');
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/announcements/${encodeURIComponent(item.id)}`, { method: 'DELETE' }), 'Could not delete announcement.');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete announcement.', 'error');
    }
  }

  return (
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={create}>
        <h3>Write an announcement</h3>
        <label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Message<textarea required maxLength={5000} rows={6} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} /></label>
        <label>Audience<select value={form.teamId} onChange={(event) => setForm({ ...form, teamId: event.target.value })}>
          <option value="">All staff</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
        </select></label>
        <label className="staff-checkbox-label"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /> Publish immediately</label>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save announcement'}</button>
      </form>
      <section className="staff-admin-card">
        <div className="staff-card-heading"><h3>Announcements</h3><span>{items.length} total</span></div>
        {!items.length ? <p className="staff-help">No announcements yet.</p> : items.map((item) => (
          <article className="staff-tool-card" key={item.id}>
            <div className="staff-tool-card-heading"><h4>{item.title}</h4><span className={`staff-status staff-status--${item.published ? 'active' : 'pending'}`}>{item.published ? 'Published' : 'Draft'}</span></div>
            <p className="staff-pre-wrap">{item.body}</p>
            {item.teamName && <p className="staff-help">Audience: {item.teamName}</p>}
            <div className="staff-inline-buttons">
              <button className="staff-text-button" type="button" onClick={() => toggle(item)}>{item.published ? 'Unpublish' : 'Publish'}</button>
              <button className="staff-text-button staff-danger-button" type="button" onClick={() => remove(item)}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function StaffLeaveAdminPanel() {
  const [requests, setRequests] = useState([]);
  async function load() {
    try {
      setRequests(await readJson(await apiFetch('/api/manage/staff/leave'), 'Could not load leave requests.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load leave requests.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function review(item, status) {
    const reviewNote = window.prompt(`Optional note for ${item.staffName}:`, '');
    if (reviewNote === null) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/leave/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewNote }),
      }), 'Could not review leave request.');
      toast(`Leave request ${status}.`, 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not review leave request.', 'error');
    }
  }

  return (
    <section className="staff-admin-card">
      <div className="staff-card-heading"><h3>Leave requests</h3><span>{requests.filter((item) => item.status === 'pending').length} pending</span></div>
      {!requests.length ? <p className="staff-help">Staff leave requests will appear here.</p> : (
        <div className="staff-tool-list">
          {requests.map((item) => (
            <article className="staff-tool-card" key={item.id}>
              <div className="staff-tool-card-heading"><h4>{item.staffName} <small>{item.staffEmail}</small></h4><span className={`staff-status staff-status--${item.status}`}>{item.status}</span></div>
              <p><strong>{dateRange(item)}</strong></p>
              <p>{item.reason}</p>
              {item.reviewNote && <p className="staff-help">Admin note: {item.reviewNote}</p>}
              {item.status === 'pending' && <div className="staff-inline-buttons">
                <button className="btn btn-primary" type="button" onClick={() => review(item, 'approved')}>Approve</button>
                <button className="btn btn-secondary" type="button" onClick={() => review(item, 'rejected')}>Reject</button>
              </div>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function StaffDocumentsAdminPanel() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', category: 'General' });
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/documents'), 'Could not load documents.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load documents.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function upload(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    try {
      await readJson(await apiFetch('/api/manage/staff/documents', {
        method: 'POST',
        body: new FormData(formElement),
      }), 'Could not upload the document.');
      formElement.reset();
      setForm({ title: '', category: 'General' });
      toast('Shared document uploaded.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not upload the document.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/documents/${encodeURIComponent(item.id)}`, { method: 'DELETE' }), 'Could not delete document.');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete document.', 'error');
    }
  }

  return (
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={upload}>
        <h3>Share a document</h3>
        <label>Document title<input required name="title" maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Category<input name="category" maxLength={60} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
        <label>File (PDF, Word, Excel, CSV, text, JPEG, PNG, WebP; max 3 MB)<input required type="file" name="file" accept=".pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.webp" /></label>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Uploading…' : 'Upload document'}</button>
      </form>
      <section className="staff-admin-card">
        <div className="staff-card-heading"><h3>Shared library</h3><span>{items.length} documents</span></div>
        {!items.length ? <p className="staff-help">Documents you share will appear here.</p> : items.map((item) => (
          <article className="staff-document-item" key={item.id}>
            <div><span className="staff-document-icon">FILE</span><div><h4>{item.title}</h4><p>{item.category} · {item.fileName}</p></div></div>
            <div className="staff-inline-buttons">
              <a className="staff-text-button" href={`/api/manage/staff/documents/${encodeURIComponent(item.id)}`}>Download</a>
              <button className="staff-text-button staff-danger-button" type="button" onClick={() => remove(item)}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function StaffCalendarAdminPanel({ teams }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', details: '', startDate: '', endDate: '', teamId: '', allDay: true });
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/calendar'), 'Could not load staff calendar.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load staff calendar.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await readJson(await apiFetch('/api/manage/staff/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      }), 'Could not add calendar event.');
      setForm({ title: '', details: '', startDate: '', endDate: '', teamId: '', allDay: true });
      toast('Calendar event added.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not add calendar event.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete event “${item.title}”?`)) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/calendar/${encodeURIComponent(item.id)}`, { method: 'DELETE' }), 'Could not delete event.');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete event.', 'error');
    }
  }

  return (
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={create}>
        <h3>Add a calendar event</h3>
        <label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Details<textarea maxLength={2000} rows={3} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} /></label>
        <label>Start date<input type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
        <label>End date <span className="staff-optional">(optional)</span><input type="date" min={form.startDate || undefined} value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></label>
        <label>Audience<select value={form.teamId} onChange={(event) => setForm({ ...form, teamId: event.target.value })}><option value="">All staff</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add event'}</button>
      </form>
      <section className="staff-admin-card">
        <div className="staff-card-heading"><h3>Calendar & deadlines</h3><span>{items.length} items</span></div>
        {!items.length ? <p className="staff-help">Events, task deadlines, and approved leave will show here.</p> : items.map((item) => (
          <article className="staff-calendar-item" key={`${item.kind}-${item.id}`}>
            <div className="staff-calendar-date">{dateRange(item)}</div>
            <div className="staff-calendar-details">
              <span className={`staff-calendar-kind staff-calendar-kind--${item.kind}`}>{item.kind}</span>
              <h4>{item.title}</h4>
              {item.kind === 'event' && <button className="staff-text-button staff-danger-button" type="button" onClick={() => remove(item)}>Delete event</button>}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function dateRange(item) {
  return item.startDate === item.endDate ? dateLabel(item.startDate) : `${dateLabel(item.startDate)} – ${dateLabel(item.endDate)}`;
}
