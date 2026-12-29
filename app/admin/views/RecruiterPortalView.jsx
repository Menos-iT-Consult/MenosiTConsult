'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';

async function readJson(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || fallback);
  return data;
}

export default function RecruiterPortalView() {
  const [recruiters, setRecruiters] = useState([]);
  const [applications, setApplications] = useState([]);
  const [invite, setInvite] = useState({ name: '', email: '' });
  const [assignment, setAssignment] = useState({ recruiterId: '', applicationIds: [] });
  const [busy, setBusy] = useState('');

  async function load() {
    try {
      const [nextRecruiters, nextApplications] = await Promise.all([
        readJson(await apiFetch('/api/manage/recruiters'), 'Could not load recruiters.'),
        readJson(await apiFetch('/api/manage/careers/applications'), 'Could not load applicants.'),
      ]);
      setRecruiters(nextRecruiters);
      setApplications(nextApplications);
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not load recruiter data.', 'error');
    }
  }
  useEffect(() => { load(); }, []);

  async function inviteRecruiter(event) {
    event.preventDefault();
    setBusy('invite');
    try {
      const data = await readJson(await apiFetch('/api/manage/recruiters', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(invite),
      }), 'Could not issue the recruiter invitation.');
      toast(data.emailSent ? `Invitation sent to ${data.account.email}.` : `Account created, but email failed: ${data.emailError || 'Delivery failed.'}`, data.emailSent ? 'success' : 'error');
      setInvite({ name: '', email: '' });
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not invite recruiter.', 'error');
    } finally { setBusy(''); }
  }

  async function toggleStatus(recruiter) {
    const status = recruiter.status === 'active' ? 'disabled' : 'active';
    setBusy(recruiter.id);
    try {
      await readJson(await apiFetch(`/api/manage/recruiters/${encodeURIComponent(recruiter.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      }), 'Could not update recruiter access.');
      toast(`Recruiter ${status === 'active' ? 'enabled' : 'disabled'}.`, 'success');
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update recruiter access.', 'error');
    } finally { setBusy(''); }
  }

  async function assign(event) {
    event.preventDefault();
    setBusy('assign');
    try {
      const data = await readJson(await apiFetch(`/api/manage/recruiters/${encodeURIComponent(assignment.recruiterId)}/applications`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ applicationIds: assignment.applicationIds }),
      }), 'Could not assign applicants.');
      toast(`${data.assignedCount} applicant${data.assignedCount === 1 ? '' : 's'} assigned.`, 'success');
      setAssignment({ recruiterId: '', applicationIds: [] });
      await load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not assign applicants.', 'error');
    } finally { setBusy(''); }
  }

  function toggleApplication(id) {
    setAssignment((current) => ({
      ...current,
      applicationIds: current.applicationIds.includes(id)
        ? current.applicationIds.filter((value) => value !== id)
        : [...current.applicationIds, id],
    }));
  }

  return <section className="staff-admin">
    <div className="staff-admin-heading"><div><p className="staff-eyebrow">RECRUITMENT OPERATIONS</p><h2>Recruiter portal</h2><p>Issue recruiter accounts and assign career applicants for recruitment and interviews.</p></div><a className="btn btn-secondary" href="https://recruiter.menositconsult.com" target="_blank" rel="noreferrer">Open recruiter portal ↗</a></div>
    <div className="staff-admin-grid">
      <form className="staff-admin-card staff-admin-form" onSubmit={inviteRecruiter}><h3>Invite a recruiter</h3><label>Full name<input required maxLength={120} value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} /></label><label>Work email<input required type="email" maxLength={254} value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} /></label><p className="staff-help">The recruiter receives a one-time password setup link valid for seven days.</p><button className="btn btn-primary" disabled={busy === 'invite'}>{busy === 'invite' ? 'Sending…' : 'Send invitation'}</button></form>
      <form className="staff-admin-card staff-admin-form" onSubmit={assign}><h3>Assign applicants</h3><label>Recruiter<select required value={assignment.recruiterId} onChange={(event) => setAssignment({ ...assignment, recruiterId: event.target.value })}><option value="">Choose recruiter</option>{recruiters.filter((recruiter) => recruiter.status === 'active').map((recruiter) => <option key={recruiter.id} value={recruiter.id}>{recruiter.name}</option>)}</select></label><fieldset className="staff-member-picker"><legend>Career applicants</legend>{applications.map((application) => <label key={application.id}><input type="checkbox" checked={assignment.applicationIds.includes(application.id)} onChange={() => toggleApplication(application.id)} /><span>{application.name}<small>{application.postingTitle} · {application.status}</small></span></label>)}</fieldset><button className="btn btn-primary" disabled={busy === 'assign' || !assignment.recruiterId || !assignment.applicationIds.length}>{busy === 'assign' ? 'Assigning…' : 'Assign selected applicants'}</button></form>
    </div>
    <section className="staff-admin-card"><div className="staff-card-heading"><h3>Recruiters</h3><span>{recruiters.length} total</span></div>{!recruiters.length ? <p className="staff-help">Invite the first recruiter above.</p> : <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Name</th><th>Email</th><th>Applicants</th><th>Status</th><th>Action</th></tr></thead><tbody>{recruiters.map((recruiter) => <tr key={recruiter.id}><td>{recruiter.name}</td><td>{recruiter.email}</td><td>{recruiter.applicantCount}</td><td><span className={`staff-status staff-status--${recruiter.status}`}>{recruiter.status}</span></td><td>{recruiter.status !== 'pending' && <button type="button" className="staff-text-button" disabled={busy === recruiter.id} onClick={() => toggleStatus(recruiter)}>{recruiter.status === 'active' ? 'Disable' : 'Enable'}</button>}</td></tr>)}</tbody></table></div>}</section>
  </section>;
}
