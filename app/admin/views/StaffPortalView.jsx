'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';

const EMPTY_INVITE = { name: '', email: '' };
const EMPTY_TASK = { staffId: '', title: '', description: '', dueDate: '' };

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
        body: JSON.stringify(task),
      });
      const data = await readJson(response, 'Could not assign the task.');
      setTask((current) => ({ ...EMPTY_TASK, staffId: current.staffId }));
      toast(
        data.emailSent
          ? `Task assigned and email sent to ${data.task.staffEmail}.`
          : `Task assigned, but email was not sent: ${data.emailError || 'Email delivery failed.'}`,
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
            <select required value={task.staffId} onChange={(event) => setTask({ ...task, staffId: event.target.value })}>
              <option value="">Choose active staff</option>
              {activeAccounts.map((account) => <option key={account.id} value={account.id}>{account.name} — {account.email}</option>)}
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
                  <p>{item.staffName} · {item.staffEmail} · Due {formatDate(item.dueDate)}</p>
                  <p className="staff-task-description">{item.description}</p>
                </div>
                <span className={`staff-status staff-status--${item.status}`}>{item.status.replace('_', ' ')}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
