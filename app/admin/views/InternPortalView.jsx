'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';

async function readJson(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || fallback);
  return data;
}

export default function InternPortalView() {
  const [interns, setInterns] = useState([]);
  const [invite, setInvite] = useState({ name: '', email: '', department: '' });
  const [task, setTask] = useState({ internId: '', title: '', description: '', dueDate: '' });
  const [announcement, setAnnouncement] = useState({ title: '', body: '' });
  const [busy, setBusy] = useState('');

  async function load() {
    try {
      setInterns(await readJson(await apiFetch('/api/manage/interns'), 'Could not load intern accounts.'));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load intern accounts.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function inviteIntern(event) {
    event.preventDefault();
    setBusy('invite');
    try {
      const data = await readJson(await apiFetch('/api/manage/interns', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(invite),
      }), 'Could not invite the intern.');
      toast(data.emailSent ? `Intern invitation sent to ${data.account.email}.` : `Account created, but email failed: ${data.emailError || 'Delivery failed.'}`, data.emailSent ? 'success' : 'error');
      setInvite({ name: '', email: '', department: '' });
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not invite the intern.', 'error');
    } finally { setBusy(''); }
  }

  async function toggleStatus(intern) {
    const status = intern.status === 'active' ? 'disabled' : 'active';
    setBusy(intern.id);
    try {
      await readJson(await apiFetch(`/api/manage/interns/${encodeURIComponent(intern.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      }), 'Could not update the intern.');
      toast(`Intern account ${status === 'active' ? 'enabled' : 'disabled'}.`, 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update the intern.', 'error');
    } finally { setBusy(''); }
  }

  async function assignTask(event) {
    event.preventDefault();
    setBusy('task');
    try {
      await readJson(await apiFetch(`/api/manage/interns/${encodeURIComponent(task.internId)}/tasks`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(task),
      }), 'Could not assign the task.');
      toast('Intern task assigned.', 'success');
      setTask({ internId: '', title: '', description: '', dueDate: '' });
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not assign the task.', 'error');
    } finally { setBusy(''); }
  }

  async function publishAnnouncement(event) {
    event.preventDefault();
    setBusy('announcement');
    try {
      await readJson(await apiFetch('/api/manage/interns/announcements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(announcement),
      }), 'Could not publish the announcement.');
      toast('Intern announcement published.', 'success');
      setAnnouncement({ title: '', body: '' });
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not publish the announcement.', 'error');
    } finally { setBusy(''); }
  }

  return <section className="staff-admin">
    <div className="staff-admin-heading"><div><p className="staff-eyebrow">PROGRAMME OPERATIONS</p><h2>Intern portal</h2><p>Invite interns, assign work, and publish programme announcements.</p></div><a className="btn btn-secondary" href="https://intern.menositconsult.com" target="_blank" rel="noreferrer">Open intern portal ↗</a></div>
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={inviteIntern}><h3>Invite an intern</h3><label>Full name<input required maxLength={120} value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} /></label><label>Work email<input required type="email" maxLength={254} value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} /></label><label>Department<input maxLength={100} value={invite.department} onChange={(event) => setInvite({ ...invite, department: event.target.value })} /></label><p className="staff-help">They receive a one-time password setup link valid for 7 days.</p><button className="btn btn-primary" disabled={busy === 'invite'}>{busy === 'invite' ? 'Sending…' : 'Send invitation'}</button></form>
      <form className="staff-admin-card staff-admin-form" onSubmit={assignTask}><h3>Assign intern work</h3><label>Intern<select required value={task.internId} onChange={(event) => setTask({ ...task, internId: event.target.value })}><option value="">Choose an intern</option>{interns.filter((intern) => intern.status === 'active').map((intern) => <option key={intern.id} value={intern.id}>{intern.name}</option>)}</select></label><label>Task title<input required maxLength={160} value={task.title} onChange={(event) => setTask({ ...task, title: event.target.value })} /></label><label>Instructions<textarea required maxLength={4000} rows={4} value={task.description} onChange={(event) => setTask({ ...task, description: event.target.value })} /></label><label>Due date<input type="date" value={task.dueDate} onChange={(event) => setTask({ ...task, dueDate: event.target.value })} /></label><button className="btn btn-primary" disabled={busy === 'task'}>{busy === 'task' ? 'Assigning…' : 'Assign task'}</button></form>
      <form className="staff-admin-card staff-admin-form" onSubmit={publishAnnouncement}><h3>Publish an announcement</h3><label>Title<input required maxLength={160} value={announcement.title} onChange={(event) => setAnnouncement({ ...announcement, title: event.target.value })} /></label><label>Announcement<textarea required maxLength={5000} rows={5} value={announcement.body} onChange={(event) => setAnnouncement({ ...announcement, body: event.target.value })} /></label><button className="btn btn-primary" disabled={busy === 'announcement'}>{busy === 'announcement' ? 'Publishing…' : 'Publish'}</button></form>
    </div>
    <section className="staff-admin-card"><div className="staff-card-heading"><h3>Intern accounts</h3><span>{interns.length} total</span></div>{!interns.length ? <p className="staff-help">Invite the first intern above.</p> : <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Status</th><th>Tasks</th><th>Action</th></tr></thead><tbody>{interns.map((intern) => <tr key={intern.id}><td>{intern.name}</td><td>{intern.email}</td><td>{intern.department || '—'}</td><td><span className={`staff-status staff-status--${intern.status}`}>{intern.status}</span></td><td>{intern.taskCount}</td><td>{intern.status !== 'pending' && <button type="button" className="staff-text-button" disabled={busy === intern.id} onClick={() => toggleStatus(intern)}>{intern.status === 'active' ? 'Disable' : 'Enable'}</button>}</td></tr>)}</tbody></table></div>}</section>
  </section>;
}
