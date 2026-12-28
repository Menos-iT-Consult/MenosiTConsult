'use client';

import { useState } from 'react';

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

async function requestJson(url, options, admin) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && admin) window.location.replace('/admin/login');
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export function StaffTaskTools({ task, onRefresh, timerBlocked, statusBlocked }) {
  return <TaskTools task={task} admin={false} onRefresh={onRefresh} timerBlocked={timerBlocked} statusBlocked={statusBlocked} />;
}

export function AdminTaskTools({ task, onRefresh }) {
  return <TaskTools task={task} admin onRefresh={onRefresh} />;
}

function TaskTools({ task, admin, onRefresh, timerBlocked = false, statusBlocked = false }) {
  const [comments, setComments] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const base = admin
    ? `/api/manage/staff/tasks/${encodeURIComponent(task.id)}`
    : `/api/staff/tasks/${encodeURIComponent(task.id)}`;

  async function loadDiscussion() {
    if (loaded) return;
    setBusy('load');
    setError('');
    try {
      const [nextComments, nextAttachments] = await Promise.all([
        requestJson(`${base}/comments`, undefined, admin),
        requestJson(`${base}/attachments`, undefined, admin),
      ]);
      setComments(nextComments);
      setAttachments(nextAttachments);
      setLoaded(true);
    } catch (requestError) {
      setError(requestError.message || 'Could not load task discussion.');
    } finally {
      setBusy('');
    }
  }

  async function addComment(event) {
    event.preventDefault();
    setBusy('comment');
    setError('');
    setNotice('');
    try {
      const saved = await requestJson(`${base}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: comment }),
      }, admin);
      setComments((current) => [...current, saved]);
      setComment('');
      if (saved.emailErrors) {
        setNotice(`${saved.emailErrors} notification email${saved.emailErrors === 1 ? '' : 's'} failed and will be retried automatically.`);
      }
    } catch (requestError) {
      setError(requestError.message || 'Could not post the comment.');
    } finally {
      setBusy('');
    }
  }

  async function uploadFile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy('file');
    setError('');
    try {
      const saved = await requestJson(`${base}/attachments`, { method: 'POST', body: data }, admin);
      setAttachments((current) => [...current, saved]);
      form.reset();
      onRefresh?.();
    } catch (requestError) {
      setError(requestError.message || 'Could not upload the attachment.');
    } finally {
      setBusy('');
    }
  }

  async function updateStatus(status) {
    setBusy('status');
    setError('');
    try {
      await requestJson(`/api/staff/tasks/${encodeURIComponent(task.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }, false);
      onRefresh?.();
    } catch (requestError) {
      setError(requestError.message || 'Could not update task status.');
    } finally {
      setBusy('');
    }
  }

  async function toggleTimer() {
    const action = task.timerStartedAt ? 'stop' : 'start';
    setBusy('timer');
    setError('');
    try {
      await requestJson(`/api/staff/tasks/${encodeURIComponent(task.id)}/time`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      }, false);
      onRefresh?.();
    } catch (requestError) {
      setError(requestError.message || 'Could not update task timer.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="staff-task-tools">
      <div className="staff-task-tool-actions">
        <span className="staff-task-time">Tracked: {formatDuration(task.timeSeconds || 0)}</span>
        {!admin && (task.status !== 'completed' || task.timerStartedAt) && (
          <button type="button" className="staff-tool-button" disabled={busy === 'timer' || (timerBlocked && !task.timerStartedAt) || (statusBlocked && !task.timerStartedAt)} onClick={toggleTimer}>
            {busy === 'timer' ? 'Saving…' : task.timerStartedAt ? 'Stop timer' : 'Start timer'}
          </button>
        )}
        {!admin && (
          <label className="staff-status-control">
            Update status
            <select value={task.status} disabled={busy === 'status'} onChange={(event) => updateStatus(event.target.value)}>
              <option value="pending">Pending</option>
              <option value="in_progress" disabled={statusBlocked}>In progress</option>
              <option value="completed" disabled={statusBlocked}>Completed</option>
            </select>
          </label>
        )}
      </div>
      {task.teamName && <p className="staff-team-task-note">Shared team task · any assigned team member can update its status.</p>}
      {error && <p className="staff-form-error" role="alert">{error}</p>}
      {notice && <p className="staff-form-error" role="status">{notice}</p>}
      <details className="staff-task-discussion" onToggle={(event) => event.currentTarget.open && loadDiscussion()}>
        <summary>Comments & attachments</summary>
        {busy === 'load' && <p className="staff-tool-muted">Loading discussion…</p>}
        {loaded && comments.length === 0 && <p className="staff-tool-muted">No comments yet.</p>}
        {comments.map((item) => (
          <div className="staff-comment" key={item.id}>
            <div><strong>{item.authorName}</strong><time>{new Date(item.createdAt).toLocaleString()}</time></div>
            <p>{item.body}</p>
          </div>
        ))}
        {loaded && attachments.map((item) => (
          <a
            className="staff-attachment-link"
            key={item.id}
            href={`${base}/attachments/${encodeURIComponent(item.id)}`}
          >
            {item.fileName} <small>{(item.byteSize / 1024).toFixed(0)} KB · {item.uploadedBy}</small>
          </a>
        ))}
        <form className="staff-tool-form" onSubmit={addComment}>
          <label>
            Add a comment
            <textarea required maxLength={2000} rows={2} value={comment} onChange={(event) => setComment(event.target.value)} />
          </label>
          <button type="submit" className="staff-tool-button" disabled={busy === 'comment' || !comment.trim()}>
            {busy === 'comment' ? 'Posting…' : 'Post comment'}
          </button>
        </form>
        <form className="staff-tool-form staff-file-form" onSubmit={uploadFile}>
          <label>Attach a file (max 3 MB)<input name="file" type="file" required accept=".pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.webp" /></label>
          <button type="submit" className="staff-tool-button" disabled={busy === 'file'}>{busy === 'file' ? 'Uploading…' : 'Upload attachment'}</button>
        </form>
      </details>
    </div>
  );
}
