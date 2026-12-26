'use client';

import { useCallback, useEffect, useState } from 'react';

function formatDate(value) {
  if (!value) return 'No due date';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function StaffPortal() {
  const [staff, setStaff] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sessionResponse, tasksResponse] = await Promise.all([
        fetch('/api/staff/me', { credentials: 'same-origin' }),
        fetch('/api/staff/tasks', { credentials: 'same-origin' }),
      ]);
      if (sessionResponse.status === 401 || tasksResponse.status === 401) {
        window.location.replace('/staff/login');
        return;
      }
      const [sessionData, taskData] = await Promise.all([sessionResponse.json(), tasksResponse.json()]);
      if (!sessionResponse.ok) throw new Error(sessionData.error || 'Could not verify your session.');
      if (!tasksResponse.ok) throw new Error(taskData.error || 'Could not load your tasks.');
      setStaff(sessionData.staff);
      setTasks(taskData);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the staff portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function changeStatus(task, status) {
    setUpdating(task.id);
    setError('');
    try {
      const response = await fetch(`/api/staff/tasks/${encodeURIComponent(task.id)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not update this task.');
      setTasks((current) => current.map((item) => item.id === task.id ? data : item));
    } catch (requestError) {
      setError(requestError.message || 'Could not update this task.');
    } finally {
      setUpdating('');
    }
  }

  async function signOut() {
    try {
      const response = await fetch('/api/staff/auth/logout', { method: 'POST', credentials: 'same-origin' });
      if (!response.ok) throw new Error('Could not sign out. Please try again.');
      window.location.replace('/staff/login');
    } catch (requestError) {
      setError(requestError.message || 'Could not sign out. Please try again.');
    }
  }

  const outstanding = tasks.filter((task) => task.status !== 'completed').length;

  return (
    <main className="staff-dashboard">
      <header className="staff-dashboard-header">
        <a className="staff-brand" href="/">
          <img src="/assets/logo-black.png" alt="" />
          <span>Menos iT Consult <small>Staff Portal</small></span>
        </a>
        <button type="button" className="staff-signout" onClick={signOut}>Sign out</button>
      </header>
      <section className="staff-dashboard-content">
        <div className="staff-welcome">
          <div>
            <p className="staff-eyebrow">YOUR WORKSPACE</p>
            <h1>{staff ? `Hello, ${staff.name.split(' ')[0]}` : 'Your tasks'}</h1>
            <p>Review your assignments and keep your progress up to date.</p>
          </div>
          <div className="staff-task-count"><strong>{outstanding}</strong><span>open {outstanding === 1 ? 'task' : 'tasks'}</span></div>
        </div>

        {error && <p className="staff-form-error staff-inline-error" role="alert">{error}</p>}
        {loading ? <div className="staff-empty">Loading your tasks…</div> : tasks.length === 0 ? (
          <div className="staff-empty"><span>✓</span><h2>You’re all caught up</h2><p>New assignments from your administrator will appear here.</p></div>
        ) : (
          <div className="staff-portal-task-list">
            {tasks.map((task) => (
              <article className={`staff-portal-task staff-portal-task--${task.status}`} key={task.id}>
                <div className="staff-portal-task-top">
                  <span className={`staff-status staff-status--${task.status}`}>{task.status.replace('_', ' ')}</span>
                  <span className="staff-task-due">Due {formatDate(task.dueDate)}</span>
                </div>
                <h2>{task.title}</h2>
                <p>{task.description}</p>
                <label className="staff-status-control">
                  Update status
                  <select
                    value={task.status}
                    disabled={updating === task.id}
                    onChange={(event) => changeStatus(task, event.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
