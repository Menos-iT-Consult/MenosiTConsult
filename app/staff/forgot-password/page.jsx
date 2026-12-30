'use client';

import { useState } from 'react';

export default function StaffForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/staff/auth/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not process the request.');
      setNotice(data.message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="staff-auth-page"><section className="staff-auth-card"><h1>Reset your staff password</h1><p>Enter your work email. If an active account exists, we will send a one-time reset link.</p><form onSubmit={submit}><label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>{notice && <p className="staff-form-success" role="status">{notice}</p>}<button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button></form><p className="staff-auth-foot"><a href="/staff/login">Back to sign in</a></p></section></main>;
}
