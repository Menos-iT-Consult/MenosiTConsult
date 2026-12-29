'use client';

import { useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';

export default function BroadcastView() {
  const [form, setForm] = useState({ audience: 'all', subject: '', message: '' });
  const [busy, setBusy] = useState(false);

  async function send(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch('/api/manage/communications/broadcast', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not send the broadcast.');
      toast(`Broadcast complete: ${data.sent} sent, ${data.failed} failed across ${data.recipients} recipients.`, data.failed ? 'error' : 'success');
      setForm({ ...form, subject: '', message: '' });
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not send the broadcast.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return <section className="staff-admin">
    <div className="staff-admin-heading"><div><p className="staff-eyebrow">COMMUNICATIONS</p><h2>Email broadcast</h2><p>Send one beautiful branded message to staff, interns, recruiters, or career applicants.</p></div></div>
    <form className="staff-admin-card staff-admin-form" onSubmit={send}>
      <label>Audience<select value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })}><option value="all">All staff, interns, recruiters & applicants</option><option value="staff">Staff only</option><option value="interns">Interns only</option><option value="recruiters">Recruiters only</option><option value="applicants">Career applicants only</option></select></label>
      <label>Subject<input required maxLength={200} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="Important update" /></label>
      <label>Message<textarea required maxLength={10000} rows={12} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Write your message..." /></label>
      <p className="staff-help">Recipients receive a personalised Menos iT Consult HTML email. Your message is never publicly displayed.</p>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending broadcast…' : 'Send broadcast'}</button>
    </form>
  </section>;
}
