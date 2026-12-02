'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

function amount(value) {
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function AcademyPaymentReviewPage() {
  const router = useRouter();
  const [submissions, setSubmissions] = useState([]);
  const [moolreAttempts, setMoolreAttempts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/academy/admin/payments?status=${statusFilter}`, {
        credentials: 'include',
      });
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load payment submissions.');
      setSubmissions(result.submissions || []);
      setMoolreAttempts(result.moolreAttempts || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load payment submissions.');
    } finally {
      setLoading(false);
    }
  }, [router, statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function review(submission, approve) {
    if (approve && !window.confirm(`Verify the ${amount(submission.invoice_amount)} payment for ${submission.student_number}?`)) return;
    const reviewNote = approve
      ? ''
      : (window.prompt('Reason for rejecting this payment reference:') || '').trim();
    if (!approve && !reviewNote) return;
    setSaving(submission.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/admin/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: submission.id, approve, reviewNote }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not review payment.');
      setSubmissions((current) => current.filter((item) => item.id !== submission.id));
      setNotice(approve
        ? `Payment verified. ${submission.student_number} can now download the receipt.`
        : `Payment reference rejected for ${submission.student_number}.`);
    } catch (reviewError) {
      setError(reviewError.message || 'Could not review payment.');
    } finally {
      setSaving('');
    }
  }

  return (
    <main className="ap-main">
      <header className="ap-page-head ap-admin-heading">
        <div>
          <h1>Payment review</h1>
          <p>Review historical student-submitted payment references. New student payments use Moolre Mobile Money prompts.</p>
        </div>
        <label className="ap-filter-field">Show
          <select className="ap-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="pending">Awaiting review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All submissions</option>
          </select>
        </label>
      </header>
      {error && <div className="ap-error" role="alert">{error}</div>}
      {notice && <div className="ap-success" role="status">{notice}</div>}
      <section className="ap-section">
        <div className="ap-card-heading">
          <div>
            <h2>Moolre Mobile Money activity</h2>
            <p className="ap-muted">Recent direct payment requests and confirmed transactions.</p>
          </div>
        </div>
        {loading ? <p>Loading Moolre activity…</p> : moolreAttempts.length ? (
          <div className="ap-stack">
            {moolreAttempts.map((attempt) => (
              <article className="ap-card" key={attempt.id}>
                <div className="ap-card-heading">
                  <div>
                    <h3>{attempt.invoice_title || 'Academy fee'} · {amount(attempt.amount)}</h3>
                    <p className="ap-muted">
                      {attempt.first_name} {attempt.last_name} · {attempt.student_number} · {attempt.email}
                    </p>
                  </div>
                  <span className={`ap-chip ${attempt.status === 'succeeded' ? 'ap-chip-active' : attempt.status === 'failed' ? 'ap-chip-pending' : 'ap-chip-neutral'}`}>
                    {attempt.status === 'otp_required' ? 'Verification needed' : attempt.status}
                  </span>
                </div>
                <dl className="ap-defs">
                  <div className="ap-def"><dt>Network</dt><dd>{attempt.payer_network || attempt.network}</dd></div>
                  <div className="ap-def"><dt>MITA reference</dt><dd>{attempt.external_ref}</dd></div>
                  {attempt.transaction_id && <div className="ap-def"><dt>Moolre transaction</dt><dd>{attempt.transaction_id}</dd></div>}
                  {attempt.third_party_reference && <div className="ap-def"><dt>Network reference</dt><dd>{attempt.third_party_reference}</dd></div>}
                  {attempt.payer_name && <div className="ap-def"><dt>Payer name</dt><dd>{attempt.payer_name}</dd></div>}
                  <div className="ap-def"><dt>Started</dt><dd>{displayDate(attempt.created_at)}</dd></div>
                  {attempt.completed_at && <div className="ap-def"><dt>Completed</dt><dd>{displayDate(attempt.completed_at)}</dd></div>}
                  {attempt.failure_reason && <div className="ap-def"><dt>Note</dt><dd>{attempt.failure_reason}</dd></div>}
                </dl>
              </article>
            ))}
          </div>
        ) : <div className="ap-card ap-empty"><p>No Moolre payment requests yet.</p></div>}
      </section>
      {loading ? <p>Loading payment submissions…</p> : submissions.length ? (
        <div className="ap-stack">
          {submissions.map((submission) => (
            <article className="ap-card" key={submission.id}>
              <div className="ap-card-heading">
                <div>
                  <h2>{submission.invoice_title || 'Academy fee'} · {amount(submission.invoice_amount)}</h2>
                  <p className="ap-muted">
                    {submission.first_name} {submission.last_name} · {submission.student_number} · {submission.email}
                  </p>
                </div>
                <span className="ap-chip ap-chip-neutral">{submission.status}</span>
              </div>
              <dl className="ap-defs">
                <div className="ap-def"><dt>Method</dt><dd>{submission.method}</dd></div>
                <div className="ap-def"><dt>Reference</dt><dd>{submission.reference}</dd></div>
                <div className="ap-def"><dt>Submitted</dt><dd>{displayDate(submission.submitted_at)}</dd></div>
                <div className="ap-def"><dt>Student note</dt><dd>{submission.note || '—'}</dd></div>
                {submission.review_note && <div className="ap-def"><dt>Review note</dt><dd>{submission.review_note}</dd></div>}
              </dl>
              {submission.status === 'pending' && (
                <div className="ap-actions">
                  <button
                    className="ap-button ap-button-primary"
                    type="button"
                    disabled={!!saving}
                    onClick={() => review(submission, true)}
                  >
                    {saving === submission.id ? 'Reviewing…' : 'Verify payment'}
                  </button>
                  <button
                    className="ap-button"
                    type="button"
                    disabled={!!saving}
                    onClick={() => review(submission, false)}
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : <div className="ap-card ap-empty"><p>No payment submissions in this category.</p></div>}
    </main>
  );
}
