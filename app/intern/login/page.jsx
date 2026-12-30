'use client';

import { useState } from 'react';
import StaffPasswordInput from '../../staff/ui/StaffPasswordInput';

export default function InternLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/intern/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not sign in.');
      window.location.assign('/intern/portal');
    } catch (requestError) {
      setError(requestError.message || 'Could not sign in.');
      setBusy(false);
    }
  }

  return <main className="staff-auth-page"><section className="staff-auth-card">
    <a className="staff-brand" href="https://menositconsult.com"><img src="/assets/logo-black.png" alt="" /><span>Menos iT Consult <small>Intern Portal</small></span></a>
    <h1>Welcome, intern</h1>
    <p>Sign in to view assignments, announcements, and your programme details.</p>
    <form onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label>Password<StaffPasswordInput autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="staff-auth-foot"><a href="/intern/forgot-password">Forgot your password?</a></p>
    <p className="staff-auth-foot">Intern accounts are issued by Menos iT Consult.</p>
  </section></main>;
}
