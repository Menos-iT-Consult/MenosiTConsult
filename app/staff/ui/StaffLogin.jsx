'use client';

import { useState } from 'react';
import StaffPasswordInput from './StaffPasswordInput';

export default function StaffLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/staff/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not sign in.');
      window.location.assign('/staff/portal');
    } catch (requestError) {
      setError(requestError.message || 'Could not sign in.');
      setBusy(false);
    }
  }

  return (
    <main className="staff-auth-page">
      <section className="staff-auth-card">
        <a className="staff-brand" href="https://menositconsult.com">
          <img src="/assets/logo-black.png" alt="" />
          <span>Menos iT Consult <small>Staff Portal</small></span>
        </a>
        <h1>Welcome back</h1>
        <p>Sign in to view your assigned work and update task progress.</p>
        <form onSubmit={submit}>
          <label>Email address<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<StaffPasswordInput autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p className="staff-form-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="staff-auth-foot"><a href="/staff/forgot-password">Forgot your password?</a></p>
        <p className="staff-auth-foot">Staff accounts are issued by your administrator.</p>
      </section>
    </main>
  );
}
