'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';
import { AdminTaskTools } from '../../staff/ui/StaffTaskTools';

const EMPTY_INVITE = { name: '', email: '' };
const EMPTY_TASK = {
  assignee: '',
  ownerStaffId: '',
  title: '',
  description: '',
  category: 'General',
  priority: 'normal',
  dueDate: '',
  dependencyId: '',
  recurrence: '',
};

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

function notificationEmailWarning(errors) {
  return errors ? ` ${errors} notification email${errors === 1 ? '' : 's'} failed; they will be retried automatically.` : '';
}

export default function StaffPortalView() {
  const [accounts, setAccounts] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [teams, setTeams] = useState([]);
  const [overview, setOverview] = useState(null);
  const [workload, setWorkload] = useState([]);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState(EMPTY_INVITE);
  const [task, setTask] = useState(EMPTY_TASK);
  const [busy, setBusy] = useState('');
  const [accountSearch, setAccountSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatus, setTaskStatus] = useState('');
  const [taskPriority, setTaskPriority] = useState('');
  const [taskTeam, setTaskTeam] = useState('');
  const [taskDue, setTaskDue] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const response = await apiFetch('/api/manage/staff');
      const data = await readJson(response, 'Could not load staff portal data.');
      setAccounts(data.accounts);
      setTasks(data.tasks);
      setTeams(data.teams);
      setOverview(data.overview);
      setWorkload(data.workload);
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

  async function changeAccountRole(account, role) {
    setBusy(account.id);
    try {
      await readJson(await apiFetch(`/api/manage/staff/${encodeURIComponent(account.id)}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      }), 'Could not change the staff role.');
      toast(`Portal role updated to ${role.replace('_', ' ')}.`, 'success');
      await loadData();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not change the staff role.', 'error');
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
  const selectedTeamId = task.assignee.startsWith('team:') ? task.assignee.slice(5) : '';
  const selectedTeam = activeTeams.find((team) => team.id === selectedTeamId);
  const visibleAccounts = accounts.filter((account) =>
    `${account.name} ${account.email} ${account.status}`.toLowerCase().includes(accountSearch.trim().toLowerCase())
  );
  const today = new Date().toISOString().slice(0, 10);
  const week = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const visibleTasks = tasks.filter((item) =>
    (!taskStatus || item.status === taskStatus) &&
    (!taskPriority || item.priority === taskPriority) &&
    (!taskTeam || item.teamId === taskTeam) &&
    (!taskDue ||
      (taskDue === 'overdue' && item.dueDate && item.dueDate < today && item.status !== 'completed') ||
      (taskDue === 'week' && item.dueDate && item.dueDate >= today && item.dueDate <= week && item.status !== 'completed') ||
      (taskDue === 'none' && !item.dueDate)) &&
    `${item.title} ${item.assigneeName} ${item.ownerName} ${item.category}`.toLowerCase().includes(taskSearch.trim().toLowerCase())
  );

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
          ['knowledge', 'Knowledge base'],
          ['requests', 'Approvals'],
          ['goals', 'Goals'],
          ['polls', 'Polls'],
          ['feedback', 'Feedback'],
          ['templates', 'Task templates'],
          ['activity', 'Activity log'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      {tab === 'overview' && overview && (
        <>
        <div className="staff-summary-grid" aria-label="Staff portal overview">
          <div><strong>{overview.activeStaff}</strong><span>Active staff</span></div>
          <div><strong>{overview.openTasks}</strong><span>Open tasks</span></div>
          <div className={overview.overdueTasks ? 'is-warning' : ''}><strong>{overview.overdueTasks}</strong><span>Overdue tasks</span></div>
          <div><strong>{overview.dueNextWeek}</strong><span>Due this week</span></div>
          <div><strong>{overview.pendingLeave}</strong><span>Leave awaiting review</span></div>
          <div><strong>{Math.floor(overview.trackedSeconds / 3600)}h</strong><span>Time tracked</span></div>
        </div>
        <section className="staff-admin-card staff-workload-card">
          <div className="staff-card-heading"><h3>Workload by staff member</h3><span>{workload.length} active staff</span></div>
          {!workload.length ? <p className="staff-help">Active staff workload will appear here.</p> : (
            <div className="staff-table-wrap">
              <table className="staff-table">
                <thead><tr><th>Staff member</th><th>Open tasks</th><th>Overdue</th><th>Due this week</th><th>Time tracked</th></tr></thead>
                <tbody>{workload.map((member) => (
                  <tr key={member.id}>
                    <td>{member.name}</td>
                    <td>{member.openTasks}</td>
                    <td>{member.overdueTasks}</td>
                    <td>{member.dueNextWeek}</td>
                    <td>{Math.floor(member.trackedSeconds / 3600)}h {Math.floor((member.trackedSeconds % 3600) / 60)}m</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
        </>
      )}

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
            <select required value={task.assignee} onChange={(event) => setTask({ ...task, assignee: event.target.value, ownerStaffId: '' })}>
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
            Category
            <input required maxLength={80} value={task.category} onChange={(event) => setTask({ ...task, category: event.target.value })} />
          </label>
          <label>
            Priority
            <select value={task.priority} onChange={(event) => setTask({ ...task, priority: event.target.value })}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
          {selectedTeam && (
            <label>
              Task lead
              <select required value={task.ownerStaffId} onChange={(event) => setTask({ ...task, ownerStaffId: event.target.value })}>
                <option value="">Choose a lead accountable for this team task</option>
                {selectedTeam.members.filter((member) => member.status === 'active').map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Due date <span className="staff-optional">(optional)</span>
            <input type="date" value={task.dueDate} onChange={(event) => setTask({ ...task, dueDate: event.target.value })} />
          </label>
          <label>
            Prerequisite task <span className="staff-optional">(optional)</span>
            <select value={task.dependencyId} onChange={(event) => setTask({ ...task, dependencyId: event.target.value })}>
              <option value="">No prerequisite</option>
              {tasks.filter((item) => item.status !== 'completed').map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label>
            Recurring task
            <select value={task.recurrence} onChange={(event) => setTask({ ...task, recurrence: event.target.value })}>
              <option value="">No recurrence</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
            </select>
          </label>
          <button className="btn btn-primary" type="submit" disabled={(!activeAccounts.length && !activeTeams.length) || busy === 'task'}>
            {busy === 'task' ? 'Assigning…' : 'Assign task & email staff'}
          </button>
          {!activeAccounts.length && !activeTeams.length && <p className="staff-help">Activate a staff account or create an active team before assigning a task.</p>}
        </form>
      </div>

      <section className="staff-admin-card">
        <div className="staff-card-heading">
          <h3>Staff accounts</h3>
          <span>{accounts.length} total</span>
        </div>
        <label className="staff-filter-search">Search staff<input type="search" value={accountSearch} onChange={(event) => setAccountSearch(event.target.value)} placeholder="Name, email, or status" /></label>
        {loading ? <p className="staff-help">Loading staff accounts…</p> : accounts.length === 0 ? (
          <p className="staff-help">No staff accounts yet. Send the first invitation above.</p>
        ) : visibleAccounts.length ? (
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Tasks</th><th>Actions</th></tr></thead>
              <tbody>
                {visibleAccounts.map((account) => (
                  <tr key={account.id}>
                    <td>{account.name}</td>
                    <td>{account.email}</td>
                    <td><span className={`staff-status staff-status--${account.status}`}>{account.status}</span></td>
                    <td>{account.taskCount}</td>
                    <td className="staff-actions">
                      {account.status === 'active' && <label className="staff-role-control"><span className="staff-sr-only">Role for {account.name}</span><select value={account.role || 'staff'} disabled={busy === account.id} onChange={(event) => changeAccountRole(account, event.target.value)}><option value="staff">Staff</option><option value="team_lead">Team lead</option></select></label>}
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
        ) : <p className="staff-help">No staff match that search.</p>}
      </section>

      <section className="staff-admin-card">
        <div className="staff-card-heading">
          <h3>Assigned tasks</h3>
          <span>{tasks.length} total</span>
        </div>
        <div className="staff-filter-bar">
          <label>Search<input type="search" value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} placeholder="Task, assignee, category" /></label>
          <label>Status<select value={taskStatus} onChange={(event) => setTaskStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>
          <label>Priority<select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)}><option value="">All priorities</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select></label>
          <label>Team<select value={taskTeam} onChange={(event) => setTaskTeam(event.target.value)}><option value="">All teams</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
          <label>Due date<select value={taskDue} onChange={(event) => setTaskDue(event.target.value)}><option value="">Any due date</option><option value="overdue">Overdue</option><option value="week">Due this week</option><option value="none">No due date</option></select></label>
        </div>
        {loading ? <p className="staff-help">Loading tasks…</p> : tasks.length === 0 ? (
          <p className="staff-help">Tasks you assign will appear here.</p>
        ) : visibleTasks.length ? (
          <div className="staff-task-list">
            {visibleTasks.map((item) => (
              <article className="staff-task-row" key={item.id}>
                <div>
                  <h4>{item.title}</h4>
                  <p>{item.assigneeName || item.staffName} {item.staffEmail ? `· ${item.staffEmail}` : ''} · Lead: {item.ownerName || 'Not set'} · Due {formatDate(item.dueDate)}</p>
                  <p>Category: {item.category} · Priority: {item.priority}</p>
                  {item.timeSeconds > 0 && <p>Tracked time: {Math.floor(item.timeSeconds / 3600)}h {Math.floor((item.timeSeconds % 3600) / 60)}m</p>}
                  <p className="staff-task-description">{item.description}</p>
                </div>
                <span className={`staff-status staff-status--${item.status}`}>{item.status.replace('_', ' ')}</span>
                <AdminTaskTools task={item} onRefresh={loadData} />
              </article>
            ))}
          </div>
        ) : <p className="staff-help">No tasks match those filters.</p>}
      </section>
      </>}
      {tab === 'teams' && <StaffTeamsPanel teams={teams} accounts={activeAccounts} refresh={loadData} />}
      {tab === 'announcements' && <StaffAnnouncementsPanel teams={teams} />}
      {tab === 'leave' && <StaffLeaveAdminPanel />}
      {tab === 'documents' && <StaffDocumentsAdminPanel />}
      {tab === 'calendar' && <StaffCalendarAdminPanel teams={teams} />}
      {tab === 'knowledge' && <StaffKnowledgeAdminPanel />}
      {tab === 'requests' && <StaffRequestsAdminPanel />}
      {tab === 'goals' && <StaffGoalsAdminPanel />}
      {tab === 'polls' && <StaffPollsAdminPanel />}
      {tab === 'feedback' && <StaffFeedbackAdminPanel />}
      {tab === 'templates' && <StaffTaskTemplatesAdminPanel accounts={activeAccounts} teams={activeTeams} />}
      {tab === 'activity' && <StaffAuditPanel />}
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
      const result = await readJson(response, 'Could not save the team.');
      const message = form.id ? 'Team updated.' : 'Team created.';
      toast(`${message}${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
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
  const [search, setSearch] = useState('');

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
      const result = await readJson(await apiFetch('/api/manage/staff/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      }), 'Could not publish announcement.');
      setForm({ title: '', body: '', teamId: '', published: true });
      toast(`Announcement saved.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not publish announcement.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item) {
    try {
      const result = await readJson(await apiFetch(`/api/manage/staff/announcements/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !item.published }),
      }), 'Could not update announcement.');
      if (result.emailErrors) toast(`Announcement updated.${notificationEmailWarning(result.emailErrors)}`, 'error');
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

  const visibleItems = items.filter((item) =>
    `${item.title} ${item.body} ${item.teamName || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );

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
        <label className="staff-filter-search">Search announcements<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, message, or team" /></label>
        {!items.length ? <p className="staff-help">No announcements yet.</p> : !visibleItems.length ? <p className="staff-help">No announcements match that search.</p> : visibleItems.map((item) => (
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
      const result = await readJson(await apiFetch(`/api/manage/staff/leave/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewNote }),
      }), 'Could not review leave request.');
      toast(`Leave request ${status}.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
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
  const [search, setSearch] = useState('');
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
      const result = await readJson(await apiFetch('/api/manage/staff/documents', {
        method: 'POST',
        body: new FormData(formElement),
      }), 'Could not upload the document.');
      formElement.reset();
      setForm({ title: '', category: 'General' });
      toast(`Shared document uploaded.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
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

  const visibleItems = items.filter((item) =>
    `${item.title} ${item.category} ${item.fileName}`.toLowerCase().includes(search.trim().toLowerCase())
  );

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
        <label className="staff-filter-search">Search documents<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, category, or file name" /></label>
        {!items.length ? <p className="staff-help">Documents you share will appear here.</p> : !visibleItems.length ? <p className="staff-help">No documents match that search.</p> : visibleItems.map((item) => (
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
      const result = await readJson(await apiFetch('/api/manage/staff/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      }), 'Could not add calendar event.');
      setForm({ title: '', details: '', startDate: '', endDate: '', teamId: '', allDay: true });
      toast(`Calendar event added.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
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

function StaffAuditPanel() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load(query = appliedSearch) {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '150', search: query });
      setItems(await readJson(await apiFetch(`/api/manage/staff/audit?${params}`), 'Could not load the activity log.'));
    } catch (loadError) {
      if (!(loadError && loadError.auth)) setError(loadError.message || 'Could not load the activity log.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { load(''); }, []);

  function submit(event) {
    event.preventDefault();
    setAppliedSearch(search.trim());
    load(search.trim());
  }

  return (
    <section className="staff-admin-card">
      <div className="staff-card-heading">
        <div><h3>Activity log</h3><p className="staff-help">Recent staff-portal account, task, team, leave, and content changes.</p></div>
        <span>{items.length} events</span>
      </div>
      <form className="staff-filter-bar" onSubmit={submit}>
        <label>Search activity<input type="search" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Action, person, or record" /></label>
        <button className="btn btn-secondary" type="submit" disabled={busy}>{busy ? 'Loading…' : 'Search'}</button>
      </form>
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      {!error && !items.length && <p className="staff-help">{busy ? 'Loading activity…' : 'No activity matches this search.'}</p>}
      {items.length > 0 && (
        <div className="staff-tool-list">
          {items.map((item) => (
            <article className="staff-tool-card" key={item.id}>
              <div className="staff-tool-card-heading">
                <h4>{item.summary}</h4>
                <time>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</time>
              </div>
              <p>{item.actorName || 'Unknown'} · {item.action.replaceAll('_', ' ')} · {item.entityType.replaceAll('_', ' ')}</p>
              {item.metadata && Object.keys(item.metadata).length > 0 && (
                <details>
                  <summary>Details</summary>
                  <pre className="staff-audit-metadata">{JSON.stringify(item.metadata, null, 2)}</pre>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function dateRange(item) {
  return item.startDate === item.endDate ? dateLabel(item.startDate) : `${dateLabel(item.startDate)} – ${dateLabel(item.endDate)}`;
}

function StaffKnowledgeAdminPanel() {
  const empty = { id: '', title: '', category: 'General', content: '', published: true };
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [revisions, setRevisions] = useState([]);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/knowledge'), 'Could not load knowledge articles.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load knowledge articles.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await readJson(await apiFetch('/api/manage/staff/knowledge', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      }), 'Could not save the knowledge article.');
      toast(form.id ? 'Article updated.' : 'Article created.', 'success');
      setForm(empty);
      setRevisions([]);
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not save the article.', 'error');
    } finally { setBusy(false); }
  }

  async function showRevisions(item) {
    try {
      setRevisions(await readJson(await apiFetch(`/api/manage/staff/knowledge/${encodeURIComponent(item.id)}`), 'Could not load article history.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load article history.', 'error');
    }
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”?`)) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/knowledge/${encodeURIComponent(item.id)}`, { method: 'DELETE' }), 'Could not delete the article.');
      toast('Article deleted.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete the article.', 'error');
    }
  }

  return (
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={save}>
        <h3>{form.id ? 'Edit knowledge article' : 'Publish a knowledge article'}</h3>
        <label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Category<input maxLength={80} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
        <label>Content<textarea required maxLength={20000} rows={10} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} /></label>
        <label className="staff-checkbox-label"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /> Published to staff</label>
        <div className="staff-inline-buttons"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : form.id ? 'Save article' : 'Create article'}</button>{form.id && <button className="btn btn-secondary" type="button" onClick={() => setForm(empty)}>Cancel edit</button>}</div>
      </form>
      <section className="staff-admin-card">
        <div className="staff-card-heading"><h3>Knowledge library</h3><span>{items.length} articles</span></div>
        {!items.length ? <p className="staff-help">No articles created yet.</p> : items.map((item) => (
          <article className="staff-tool-card" key={item.id}>
            <div className="staff-tool-card-heading"><h4>{item.title}</h4><span className={`staff-status staff-status--${item.published ? 'active' : 'pending'}`}>{item.published ? 'Published' : 'Draft'} · v{item.version}</span></div>
            <p>{item.category}</p>
            <div className="staff-inline-buttons">
              <button className="staff-text-button" type="button" onClick={() => setForm({ id: item.id, title: item.title, category: item.category, content: item.content, published: item.published })}>Edit</button>
              <button className="staff-text-button" type="button" onClick={() => showRevisions(item)}>History</button>
              <button className="staff-text-button staff-danger-button" type="button" onClick={() => remove(item)}>Delete</button>
            </div>
          </article>
        ))}
        {!!revisions.length && <section className="staff-tool-card"><h4>Revision history</h4>{revisions.map((revision) => <details key={revision.version}><summary>Version {revision.version} · {revision.createdAt ? new Date(revision.createdAt).toLocaleString() : ''} · {revision.editedBy}</summary><p><strong>{revision.title}</strong> · {revision.category}</p><p className="staff-pre-wrap">{revision.content}</p></details>)}</section>}
      </section>
    </div>
  );
}

function StaffRequestsAdminPanel() {
  const [items, setItems] = useState([]);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/requests'), 'Could not load staff requests.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load staff requests.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function review(item, status) {
    const note = window.prompt(`Optional note for ${item.staffName}:`, '');
    if (note === null) return;
    try {
      const result = await readJson(await apiFetch(`/api/manage/staff/requests/${encodeURIComponent(item.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, note }),
      }), 'Could not review the request.');
      toast(`Request ${status}.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not review the request.', 'error');
    }
  }

  const pending = items.filter((item) => item.status === 'pending').length;
  return <section className="staff-admin-card"><div className="staff-card-heading"><h3>Expense & equipment approvals</h3><span>{pending} pending · {items.length} total</span></div>{!items.length ? <p className="staff-help">Staff approval requests will appear here.</p> : <div className="staff-tool-list">{items.map((item) => <article className="staff-tool-card" key={item.id}><div className="staff-tool-card-heading"><h4>{item.title}</h4><span className={`staff-status staff-status--${item.status}`}>{item.status}</span></div><p>{item.staffName} · {item.requestType}{item.amount != null ? ` · ${item.currency} ${Number(item.amount).toFixed(2)}` : ''}</p><p className="staff-pre-wrap">{item.details}</p>{item.reviewerNote && <p className="staff-help">Review note: {item.reviewerNote}</p>}{item.status === 'pending' && <div className="staff-inline-buttons"><button className="btn btn-primary" type="button" onClick={() => review(item, 'approved')}>Approve</button><button className="btn btn-secondary" type="button" onClick={() => review(item, 'rejected')}>Reject</button></div>}</article>)}</div>}</section>;
}

function StaffGoalsAdminPanel() {
  const [items, setItems] = useState([]);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/goals'), 'Could not load staff goals.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load staff goals.', 'error');
    }
  }
  useEffect(() => { load(); }, []);
  return <section className="staff-admin-card"><div className="staff-card-heading"><h3>Staff development goals</h3><span>{items.length} goals</span></div>{!items.length ? <p className="staff-help">Staff goals will appear here once they are created.</p> : <div className="staff-tool-list">{items.map((goal) => <article className="staff-tool-card" key={goal.id}><div className="staff-tool-card-heading"><h4>{goal.title}</h4><span className={`staff-status staff-status--${goal.status}`}>{goal.status}</span></div><p>{goal.staffName}{goal.dueDate ? ` · Target ${dateLabel(goal.dueDate)}` : ''}</p>{goal.details && <p>{goal.details}</p>}{goal.checkins?.map((checkin) => <p className="staff-goal-checkin" key={checkin.id}><strong>{checkin.progress}%</strong> {checkin.note} · {new Date(checkin.createdAt).toLocaleDateString()}</p>)}</article>)}</div>}</section>;
}

function StaffPollsAdminPanel() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ question: '', options: '' });
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/polls'), 'Could not load polls.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load polls.', 'error');
    }
  }
  useEffect(() => { load(); }, []);
  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await readJson(await apiFetch('/api/manage/staff/polls', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: form.question, options: form.options.split('\n').map((option) => option.trim()).filter(Boolean) }),
      }), 'Could not create the poll.');
      setForm({ question: '', options: '' });
      toast('Poll created.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not create the poll.', 'error');
    } finally { setBusy(false); }
  }
  async function close(item) {
    try {
      await readJson(await apiFetch(`/api/manage/staff/polls/${encodeURIComponent(item.id)}`, { method: 'PATCH' }), 'Could not close the poll.');
      toast('Poll closed.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not close the poll.', 'error');
    }
  }
  return <div className="staff-admin-grid"><form className="staff-admin-card staff-admin-form" onSubmit={create}><h3>Create a staff poll</h3><label>Question<input required maxLength={300} value={form.question} onChange={(event) => setForm({ ...form, question: event.target.value })} /></label><label>Answer options (one per line)<textarea required rows={5} value={form.options} onChange={(event) => setForm({ ...form, options: event.target.value })} /></label><p className="staff-help">Add 2 to 8 distinct options.</p><button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create poll'}</button></form><section className="staff-admin-card"><div className="staff-card-heading"><h3>Polls</h3><span>{items.length} total</span></div>{!items.length ? <p className="staff-help">No polls created yet.</p> : items.map((poll) => <article className="staff-tool-card" key={poll.id}><div className="staff-tool-card-heading"><h4>{poll.question}</h4><span className={`staff-status staff-status--${poll.status}`}>{poll.status}</span></div>{poll.options?.map((option, index) => <p key={option}>{option} · {poll.results?.[index] || 0} votes</p>)}{poll.status === 'open' && <button className="staff-text-button" type="button" onClick={() => close(poll)}>Close poll</button>}</article>)}</section></div>;
}

function StaffFeedbackAdminPanel() {
  const [feedback, setFeedback] = useState({ suggestions: [], kudos: [] });
  async function load() {
    try {
      setFeedback(await readJson(await apiFetch('/api/manage/staff/feedback'), 'Could not load staff feedback.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load staff feedback.', 'error');
    }
  }
  useEffect(() => { load(); }, []);
  return <div className="staff-tools-columns"><section className="staff-admin-card"><h3>Suggestions</h3>{!feedback.suggestions.length ? <p className="staff-help">No suggestions submitted.</p> : feedback.suggestions.map((item) => <article className="staff-tool-card" key={item.id}><div className="staff-tool-card-heading"><strong>{item.anonymous ? 'Anonymous' : item.staffName}</strong><time>{new Date(item.createdAt).toLocaleDateString()}</time></div><p className="staff-pre-wrap">{item.message}</p></article>)}</section><section className="staff-admin-card"><h3>Recognition</h3>{!feedback.kudos.length ? <p className="staff-help">No kudos yet.</p> : feedback.kudos.map((item) => <article className="staff-tool-card" key={item.id}><strong>{item.staffName} recognized {item.recipientName}</strong><p className="staff-pre-wrap">{item.message}</p><time>{new Date(item.createdAt).toLocaleDateString()}</time></article>)}</section></div>;
}

function StaffTaskTemplatesAdminPanel({ accounts, teams }) {
  const initial = { assignee: '', ownerStaffId: '', title: '', description: '', category: 'General', priority: 'normal', dueDate: '', recurrence: '' };
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setItems(await readJson(await apiFetch('/api/manage/staff/task-templates'), 'Could not load task templates.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load task templates.', 'error');
    }
  }
  useEffect(() => { load(); }, []);
  const teamId = form.assignee.startsWith('team:') ? form.assignee.slice(5) : '';
  const selectedTeam = teams.find((team) => team.id === teamId);
  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const body = {
        ...form,
        staffId: form.assignee.startsWith('staff:') ? form.assignee.slice(6) : '',
        teamId,
        ownerStaffId: teamId ? form.ownerStaffId : '',
      };
      delete body.assignee;
      await readJson(await apiFetch('/api/manage/staff/task-templates', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      }), 'Could not create the task template.');
      setForm(initial);
      toast('Task template saved.', 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not create the task template.', 'error');
    } finally { setBusy(false); }
  }
  async function run(item) {
    try {
      const result = await readJson(await apiFetch(`/api/manage/staff/task-templates/${encodeURIComponent(item.id)}`, { method: 'POST' }), 'Could not create a task from the template.');
      toast(`Task created from template.${notificationEmailWarning(result.emailErrors)}`, result.emailErrors ? 'error' : 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not run the template.', 'error');
    }
  }
  async function remove(item) {
    if (!window.confirm(`Delete template “${item.title}”?`)) return;
    try {
      await readJson(await apiFetch(`/api/manage/staff/task-templates/${encodeURIComponent(item.id)}`, { method: 'DELETE' }), 'Could not delete the template.');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete the template.', 'error');
    }
  }
  return <div className="staff-admin-grid"><form className="staff-admin-card staff-admin-form" onSubmit={create}><h3>Create a reusable task</h3><label>Assign to<select required value={form.assignee} onChange={(event) => setForm({ ...form, assignee: event.target.value, ownerStaffId: '' })}><option value="">Choose staff member or team</option><optgroup label="Staff">{accounts.map((account) => <option key={account.id} value={`staff:${account.id}`}>{account.name}</option>)}</optgroup><optgroup label="Teams">{teams.map((team) => <option key={team.id} value={`team:${team.id}`}>{team.name}</option>)}</optgroup></select></label>{selectedTeam && <label>Task lead<select required value={form.ownerStaffId} onChange={(event) => setForm({ ...form, ownerStaffId: event.target.value })}><option value="">Choose task lead</option>{selectedTeam.members.filter((member) => member.status === 'active').map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>}<label>Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label>Instructions<textarea required maxLength={4000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Category<input maxLength={80} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label><label>Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label><label>Due date<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label><label>Repeat<select value={form.recurrence} onChange={(event) => setForm({ ...form, recurrence: event.target.value })}><option value="">No recurrence</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><button className="btn btn-primary" disabled={busy || !form.assignee}>{busy ? 'Saving…' : 'Save template'}</button></form><section className="staff-admin-card"><div className="staff-card-heading"><h3>Task templates</h3><span>{items.length} saved</span></div>{!items.length ? <p className="staff-help">Save common assignments to reuse them.</p> : items.map((item) => <article className="staff-tool-card" key={item.id}><div className="staff-tool-card-heading"><h4>{item.title}</h4><span>{item.priority} priority</span></div><p>{item.staffName || item.teamName}{item.recurrence ? ` · ${item.recurrence}` : ''}</p><p>{item.description}</p><div className="staff-inline-buttons"><button className="staff-text-button" type="button" onClick={() => run(item)}>Create task</button><button className="staff-text-button staff-danger-button" type="button" onClick={() => remove(item)}>Delete</button></div></article>)}</section></div>;
}
