'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function AcademyContactInboxPage() {
  const router = useRouter();
  const [messages, setMessages] = useState([]);
  const [statusFilter, setStatusFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(
        `/api/academy/admin/contact-messages?status=${statusFilter}`,
        { credentials: 'include' }
      );
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load contact messages.');
      setMessages(result.messages || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load contact messages.');
    } finally {
      setLoading(false);
    }
  }, [router, statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function updateStatus(message, status) {
    setSaving(message.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/admin/contact-messages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: message.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update message status.');
      setMessages((current) => statusFilter && statusFilter !== status
        ? current.filter((item) => item.id !== message.id)
        : current.map((item) => item.id === message.id ? result.message : item));
      setNotice(`Message from ${message.name} marked ${status.replace('_', ' ')}.`);
    } catch (updateError) {
      setError(updateError.message || 'Could not update message status.');
    } finally {
      setSaving('');
    }
  }

  return (
    <main className="ap-main">
      <header className="ap-page-head ap-admin-heading">
        <div>
          <h1>Contact inbox</h1>
          <p>Messages submitted through the public Academy contact form.</p>
        </div>
        <label className="ap-filter-field">
          Show messages
          <select className="ap-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="open">New</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="">All messages</option>
          </select>
        </label>
      </header>
      {error && <div className="ap-error" role="alert">{error}</div>}
      {notice && <div className="ap-success" role="status">{notice}</div>}
      {loading ? <p>Loading contact messages…</p> : messages.length ? (
        <div className="ap-stack">
          {messages.map((message) => (
            <article className="ap-card" key={message.id}>
              <div className="ap-card-heading">
                <div>
                  <h2>{message.subject}</h2>
                  <p className="ap-muted">
                    {message.name} · {message.email}
                    {message.phone ? ` · ${message.phone}` : ''}
                  </p>
                  <small className="ap-muted">{displayDate(message.createdAt)}</small>
                </div>
                <span className="ap-chip ap-chip-neutral">{message.status.replace('_', ' ')}</span>
              </div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{message.message}</p>
              <div className="ap-actions">
                <a
                  className="ap-button ap-button-primary"
                  href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}`}
                >
                  Reply by email
                </a>
                {message.status !== 'resolved' && (
                  <>
                    {message.status === 'open' && (
                      <button
                        className="ap-button"
                        type="button"
                        disabled={saving === message.id}
                        onClick={() => updateStatus(message, 'in_progress')}
                      >
                        Mark in progress
                      </button>
                    )}
                    <button
                      className="ap-button"
                      type="button"
                      disabled={saving === message.id}
                      onClick={() => updateStatus(message, 'resolved')}
                    >
                      Resolve
                    </button>
                  </>
                )}
                {message.status === 'resolved' && (
                  <button
                    className="ap-button"
                    type="button"
                    disabled={saving === message.id}
                    onClick={() => updateStatus(message, 'open')}
                  >
                    Reopen
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : <div className="ap-card ap-empty"><p>No contact messages in this category.</p></div>}
    </main>
  );
}
