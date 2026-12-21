'use client';

import { useState } from 'react';

/**
 * Newsletter signup form — posts to POST /api/newsletter.
 * Same behaviour as the vanilla handler: disabled while submitting, shows
 * "Subscribed ✓" on success, "Try again" on failure.
 */
export default function NewsletterForm({
  className = 'nl-form',
  id,
  buttonLabel = 'Subscribe',
  buttonClassName = '',
}) {
  const [status, setStatus] = useState('idle'); // idle | sending | done | error
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setStatus('sending');
    setMessage('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not subscribe. Please try again later.');
      if (res.ok) {
        setStatus('done');
        setMessage(data.message || "You're subscribed. Practical IT tips coming your way.");
        setEmail('');
        setTimeout(() => {
          setStatus('idle');
          setMessage('');
        }, 5000);
      }
    } catch (error) {
      setStatus('error');
      setMessage(error.message || 'Could not subscribe. Please try again later.');
      setTimeout(() => {
        setStatus('idle');
        setMessage('');
      }, 5000);
    }
  };

  const label =
    status === 'sending'
      ? '…'
      : status === 'done'
        ? 'Subscribed ✓'
        : status === 'error'
          ? 'Try again'
          : buttonLabel;

  return (
    <form className={className} id={id} onSubmit={submit} aria-busy={status === 'sending'}>
      <input
        type="email"
        name="email"
        aria-label="Email address"
        placeholder="Your email address"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" className={buttonClassName} disabled={status === 'sending'}>
        {label}
      </button>
      {message && (
        <p
          className={`newsletter-feedback newsletter-feedback--${status}`}
          role={status === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </form>
  );
}
