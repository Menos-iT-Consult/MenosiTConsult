'use client';

import { useState } from 'react';
import StaffPasswordInput from './StaffPasswordInput';

export default function StaffSetup({ token }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/staff/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not activate the account.');
      window.location.assign('/staff/login?setup=complete');
    } catch (requestError) {
      setError(requestError.message || 'Could not activate the account.');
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
        <h1>Set up your account</h1>
        <p>Create a password to activate your staff portal access.</p>
        <form onSubmit={submit}>
          <label>Password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <label>Confirm password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          {!token && <p className="staff-form-error" role="alert">This setup link is missing its invitation token. Ask your administrator to resend the invitation.</p>}
          {error && <p className="staff-form-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy || !token}>{busy ? 'Activating…' : 'Activate account'}</button>
        </form>
        <p className="staff-auth-foot">Your invitation link can only be used once and expires after 7 days.</p>
      </section>
    </main>
  );
}
