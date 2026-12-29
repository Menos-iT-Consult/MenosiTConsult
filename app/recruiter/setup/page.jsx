'use client';

import { useEffect, useState } from 'react';
import StaffPasswordInput from '../../staff/ui/StaffPasswordInput';

export default function RecruiterSetupPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get('token') || '');
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      const response = await fetch('/api/recruiter/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not activate the account.');
      window.location.assign('/recruiter/login?setup=complete');
    } catch (requestError) {
      setError(requestError.message || 'Could not activate the account.');
      setBusy(false);
    }
  }

  return <main className="staff-auth-page"><section className="staff-auth-card">
    <a className="staff-brand" href="https://menositconsult.com"><img src="/assets/logo-black.png" alt="" /><span>Menos iT Consult <small>Recruiter Portal</small></span></a>
    <h1>Set up your recruiter account</h1>
    <p>Create a password to activate your portal access.</p>
    <form onSubmit={submit}>
      <label>Password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <label>Confirm password<StaffPasswordInput autoComplete="new-password" minLength={8} maxLength={200} required value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
      {!token && <p className="staff-form-error" role="alert">This setup link is missing its invitation token.</p>}
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy || !token}>{busy ? 'Activating…' : 'Activate account'}</button>
    </form>
  </section></main>;
}
