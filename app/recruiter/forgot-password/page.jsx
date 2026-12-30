'use client';

import { useState } from 'react';

export default function RecruiterForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/recruiter/auth/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not process the request.');
      setNotice(data.message);
    } catch (error) {
      setNotice(error.message || 'Could not process the request.');
    } finally {
      setBusy(false);
    }
  }
  return <main className="staff-auth-page"><section className="staff-auth-card"><h1>Reset your recruiter password</h1><p>Enter your work email to receive a one-time reset link.</p><form onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>{notice && <p className="staff-form-success" role="status">{notice}</p>}<button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button></form><p className="staff-auth-foot"><a href="/recruiter/login">Back to sign in</a></p></section></main>;
}
