'use client';

import { useEffect, useState } from 'react';
import StaffPasswordInput from '../../staff/ui/StaffPasswordInput';

export default function RecruiterResetPasswordPage() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => setToken(new URLSearchParams(window.location.search).get('token') || ''), []);
  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirm) return setError('The passwords do not match.');
    try {
      const response = await fetch('/api/recruiter/auth/reset-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not reset your password.');
      setNotice('Password reset successfully. You can now sign in.');
    } catch (requestError) {
      setError(requestError.message || 'Could not reset your password.');
    }
  }
  return <main className="staff-auth-page"><section className="staff-auth-card"><h1>Choose a new password</h1><form onSubmit={submit}><label>New password<StaffPasswordInput required minLength={8} maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)} /></label><label>Confirm password<StaffPasswordInput required minLength={8} maxLength={200} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>{error && <p className="staff-form-error" role="alert">{error}</p>}{notice && <p className="staff-form-success" role="status">{notice}</p>}<button type="submit" disabled={!token || Boolean(notice)}>Reset password</button></form></section></main>;
}
