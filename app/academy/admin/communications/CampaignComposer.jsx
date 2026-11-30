'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CampaignComposer({ channel }) {
  const router = useRouter();
  const isNewsletter = channel === 'newsletter';
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [recipientCount, setRecipientCount] = useState(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deliveryFailures, setDeliveryFailures] = useState([]);

  const loadAudience = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ channel });
      if (sessionId) query.set('sessionId', sessionId);
      const response = await fetch(`/api/academy/admin/campaigns?${query}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const result = await response.json();
      if (response.status === 401) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load campaign recipients.');
      setRecipientCount(result.recipients);
      setSessions(result.sessions || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load campaign recipients.');
    } finally {
      setLoading(false);
    }
  }, [channel, router, sessionId]);

  useEffect(() => {
    loadAudience();
  }, [loadAudience]);

  async function sendCampaign(event) {
    event.preventDefault();
    const label = isNewsletter ? 'newsletter email' : 'SMS';
    const audience = sessionId
      ? sessions.find((session) => session.id === sessionId)?.name || 'the selected session'
      : 'all active students';
    if (!window.confirm(`Send this ${label} to ${recipientCount} ${recipientCount === 1 ? 'student' : 'students'} in ${audience}?`)) {
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    setDeliveryFailures([]);
    try {
      const response = await fetch('/api/academy/admin/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ channel, sessionId, subject, message, confirmed: true }),
      });
      const result = await response.json();
      if (response.status === 401) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || `Could not send the ${label}.`);
      const sent = isNewsletter ? result.summary.emailSent : result.summary.smsSent;
      const failed = isNewsletter ? result.summary.emailFailed : result.summary.smsFailed;
      setNotice(`${sent} of ${result.summary.recipients} ${label}${sent === 1 ? '' : 's'} sent${failed ? `; ${failed} failed` : ''}.`);
      setDeliveryFailures(result.failures || []);
    } catch (sendError) {
      setError(sendError.message || 'Could not send the campaign.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="ap-main">
      <header className="ap-page-head ap-admin-heading">
        <div>
          <h1>Academy {isNewsletter ? 'newsletters' : 'SMS'}</h1>
          <p>
            {isNewsletter
              ? 'Send a newsletter email to active Academy students. Public-site subscribers are not included.'
              : 'Send a text message to all active Academy students or one selected session.'}
          </p>
        </div>
      </header>

      {error && <div className="ap-error" role="alert">{error}</div>}
      {notice && <div className="ap-success" role="status">{notice}</div>}
      {deliveryFailures.length > 0 && (
        <div className="ap-error" role="alert">
          <strong>Delivery failures</strong>
          <ul>
            {deliveryFailures.map((failure, index) => (
              <li key={`${failure.student}-${index}`}>{failure.student}: {failure.error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="ap-card ap-section">
        <h2>Compose {isNewsletter ? 'newsletter' : 'SMS campaign'}</h2>
        <form onSubmit={sendCampaign} className="ap-announcement-form">
          {!isNewsletter && (
            <>
              <label htmlFor="campaign-session">Audience</label>
              <select
                id="campaign-session"
                className="ap-select"
                value={sessionId}
                onChange={(event) => {
                  setSessionId(event.target.value);
                  setNotice('');
                  setDeliveryFailures([]);
                }}
              >
                <option value="">All active students</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>{session.name}</option>
                ))}
              </select>
            </>
          )}
          {isNewsletter && (
            <>
              <label htmlFor="campaign-subject">Email subject</label>
              <input
                id="campaign-subject"
                className="ap-input"
                maxLength={160}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
              />
            </>
          )}
          <label htmlFor="campaign-message">Message</label>
          <textarea
            id="campaign-message"
            className="ap-input ap-textarea"
            maxLength={isNewsletter ? 10000 : 1500}
            rows={7}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
          />
          {!isNewsletter && <p className="ap-muted">{message.length}/1,500 characters</p>}
          <p className="ap-muted" aria-live="polite">
            {loading ? 'Counting recipients…' : `${recipientCount} active ${recipientCount === 1 ? 'student' : 'students'} will receive this message.`}
          </p>
          <button
            className="ap-button ap-button-primary"
            type="submit"
            disabled={saving || loading || recipientCount < 1}
          >
            {saving ? 'Sending…' : `Send ${isNewsletter ? 'newsletter' : 'SMS'}`}
          </button>
        </form>
      </section>
    </main>
  );
}
