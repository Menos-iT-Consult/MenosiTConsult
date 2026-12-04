'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CAMPAIGN_VARIABLES } from '../../../../lib/academy-campaign-variables';

export default function CampaignComposer({ channel }) {
  const router = useRouter();
  const isNewsletter = channel === 'newsletter';
  const [sessions, setSessions] = useState([]);
  const [activePeople, setActivePeople] = useState([]);
  const [audienceType, setAudienceType] = useState('students');
  const [audienceMode, setAudienceMode] = useState('all');
  const [sessionId, setSessionId] = useState('');
  const [selectedRecipientIds, setSelectedRecipientIds] = useState([]);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [recipientCount, setRecipientCount] = useState(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deliveryFailures, setDeliveryFailures] = useState([]);
  const [focusAfterInsert, setFocusAfterInsert] = useState(null);
  const subjectRef = useRef(null);
  const messageRef = useRef(null);

  const loadAudience = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ channel, audienceType, audienceMode });
      if (audienceMode === 'session' && sessionId) query.set('sessionId', sessionId);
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
      setActivePeople(result.people || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load campaign recipients.');
    } finally {
      setLoading(false);
    }
  }, [audienceMode, audienceType, channel, router, sessionId]);

  useEffect(() => {
    loadAudience();
  }, [loadAudience]);

  useEffect(() => {
    if (!focusAfterInsert) return;
    const field = focusAfterInsert.target === 'subject' ? subjectRef.current : messageRef.current;
    if (field) {
      field.focus();
      field.setSelectionRange(focusAfterInsert.cursor, focusAfterInsert.cursor);
    }
    setFocusAfterInsert(null);
  }, [focusAfterInsert, message, subject]);

  const recipientLabel = audienceType === 'tutors' ? 'tutor' : 'student';
  const recipientLabelPlural = audienceType;
  const visibleRecipients = activePeople.filter((person) => {
    const query = recipientSearch.trim().toLowerCase();
    return !query || `${person.name} ${person.studentId}`.toLowerCase().includes(query);
  });
  const currentRecipientCount = audienceMode === 'selected'
    ? selectedRecipientIds.length
    : recipientCount;
  const audienceLabel = audienceMode === 'selected'
    ? `the selected ${recipientLabelPlural}`
    : audienceMode === 'session'
      ? sessions.find((session) => session.id === sessionId)?.name || 'the selected session'
      : `all active ${recipientLabelPlural}`;

  function setVisibleSelection(checked) {
    setSelectedRecipientIds((current) => {
      const selection = new Set(current);
      for (const person of visibleRecipients) {
        if (checked) selection.add(person.id);
        else selection.delete(person.id);
      }
      return Array.from(selection);
    });
    setNotice('');
    setDeliveryFailures([]);
  }

  function insertVariable(target, token) {
    const field = target === 'subject' ? subjectRef.current : messageRef.current;
    const value = target === 'subject' ? subject : message;
    const start = field ? field.selectionStart : value.length;
    const end = field ? field.selectionEnd : value.length;
    const nextValue = `${value.slice(0, start)}${token}${value.slice(end)}`;
    setFocusAfterInsert({ target, cursor: start + token.length });
    if (target === 'subject') setSubject(nextValue);
    else setMessage(nextValue);
  }

  function renderVariableButtons(target) {
    return (
      <div className="ap-campaign-variables">
        <p className="ap-muted">Insert a variable; it will be personalized for each recipient.</p>
        <div className="ap-campaign-variable-list">
          {CAMPAIGN_VARIABLES.map(({ token, label }) => (
            <button
              key={token}
              type="button"
              className="ap-button"
              aria-label={`Insert ${label} variable`}
              onClick={() => insertVariable(target, token)}
            >
              {token}
            </button>
          ))}
        </div>
      </div>
    );
  }

  async function sendCampaign(event) {
    event.preventDefault();
    const label = isNewsletter ? 'newsletter email' : 'SMS';
    if (!window.confirm(`Send this ${label} to ${currentRecipientCount} ${currentRecipientCount === 1 ? recipientLabel : recipientLabelPlural} in ${audienceLabel}?`)) {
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
        body: JSON.stringify({
          channel,
          audienceType,
          audienceMode,
          sessionId: audienceMode === 'session' ? sessionId : '',
          selectedRecipientIds: audienceMode === 'selected' ? selectedRecipientIds : [],
          subject,
          message,
          confirmed: true,
        }),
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
              ? 'Send a newsletter email to all active students or tutors, or only selected recipients. Public-site subscribers are not included.'
              : 'Send a text message to all active Academy students or tutors, selected recipients, or one student session.'}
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
              <li key={`${failure.recipient}-${index}`}>{failure.recipient}: {failure.error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="ap-card ap-section">
        <h2>Compose {isNewsletter ? 'newsletter' : 'SMS campaign'}</h2>
        <form onSubmit={sendCampaign} className="ap-announcement-form">
          <label htmlFor="campaign-audience-type">Send to</label>
          <select
            id="campaign-audience-type"
            className="ap-select"
            value={audienceType}
            onChange={(event) => {
              setAudienceType(event.target.value);
              setAudienceMode('all');
              setSessionId('');
              setSelectedRecipientIds([]);
              setRecipientSearch('');
              setNotice('');
              setDeliveryFailures([]);
            }}
          >
            <option value="students">Students</option>
            <option value="tutors">Tutors</option>
          </select>
          <label htmlFor="campaign-audience">Audience</label>
          <select
            id="campaign-audience"
            className="ap-select"
            value={audienceMode}
            onChange={(event) => {
              setAudienceMode(event.target.value);
              setSelectedRecipientIds([]);
              setNotice('');
              setDeliveryFailures([]);
            }}
          >
            <option value="all">All active {recipientLabelPlural}</option>
            <option value="selected">Selected {recipientLabelPlural}</option>
            {!isNewsletter && audienceType === 'students' && <option value="session">Students in a session</option>}
          </select>
          {audienceMode === 'session' && !isNewsletter && audienceType === 'students' && (
            <>
              <label htmlFor="campaign-session">Session</label>
              <select
                id="campaign-session"
                className="ap-select"
                value={sessionId}
                onChange={(event) => {
                  setSessionId(event.target.value);
                  setNotice('');
                  setDeliveryFailures([]);
                }}
                required
              >
                <option value="">Choose a session</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>{session.name}</option>
                ))}
              </select>
            </>
          )}
          {audienceMode === 'selected' && (
            <div className="ap-campaign-student-picker">
              <label htmlFor="campaign-recipient-search">Find {recipientLabelPlural}</label>
              <input
                id="campaign-recipient-search"
                className="ap-input"
                type="search"
                value={recipientSearch}
                onChange={(event) => setRecipientSearch(event.target.value)}
                placeholder={audienceType === 'students' ? 'Search by name or student ID' : 'Search by tutor name'}
              />
              <div className="ap-campaign-student-picker-actions">
                <button type="button" className="ap-button" onClick={() => setVisibleSelection(true)}>
                  Select visible
                </button>
                <button type="button" className="ap-button" onClick={() => setVisibleSelection(false)}>
                  Clear visible
                </button>
              </div>
              <div className="ap-campaign-student-list" role="group" aria-label="Select campaign recipients">
                {visibleRecipients.map((person) => (
                  <label className="ap-campaign-student-option" key={person.id}>
                    <input
                      type="checkbox"
                      checked={selectedRecipientIds.includes(person.id)}
                      onChange={(event) => {
                        setSelectedRecipientIds((current) => event.target.checked
                          ? [...current, person.id]
                          : current.filter((id) => id !== person.id));
                        setNotice('');
                        setDeliveryFailures([]);
                      }}
                    />
                    <span>{person.name || (audienceType === 'tutors' ? 'Tutor' : 'Student')}{person.studentId ? ` · ${person.studentId}` : ''}</span>
                  </label>
                ))}
                {!loading && visibleRecipients.length === 0 && (
                  <p className="ap-muted">No active {recipientLabelPlural} match this search.</p>
                )}
              </div>
            </div>
          )}
          {isNewsletter && (
            <>
              <label htmlFor="campaign-subject">Email subject</label>
              <input
                id="campaign-subject"
                className="ap-input"
                ref={subjectRef}
                maxLength={160}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
              />
              {renderVariableButtons('subject')}
            </>
          )}
          <label htmlFor="campaign-message">Message</label>
          <textarea
            id="campaign-message"
            className="ap-input ap-textarea"
            ref={messageRef}
            maxLength={isNewsletter ? 10000 : 1500}
            rows={7}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
          />
          {renderVariableButtons('message')}
          {!isNewsletter && <p className="ap-muted">{message.length}/1,500 characters</p>}
          <p className="ap-muted" aria-live="polite">
            {loading
              ? 'Loading campaign recipients…'
              : `${currentRecipientCount} ${currentRecipientCount === 1 ? recipientLabel : recipientLabelPlural} will receive this message.`}
          </p>
          <button
            className="ap-button ap-button-primary"
            type="submit"
            disabled={saving || loading || currentRecipientCount < 1 || (audienceMode === 'session' && !sessionId)}
          >
            {saving ? 'Sending…' : `Send ${isNewsletter ? 'newsletter' : 'SMS'}`}
          </button>
        </form>
      </section>
    </main>
  );
}
