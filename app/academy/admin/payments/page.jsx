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
  const [rushpayAttempts, setRushpayAttempts] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentSearchLoading, setStudentSearchLoading] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({
    studentId: '',
    sessionId: '',
    title: '',
    amount: '',
    dueDate: '',
    billingCategory: 'tuition',
  });
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [billingSaving, setBillingSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBillingOptions = useCallback(async (search = '') => {
    setStudentSearchLoading(true);
    try {
      const query = new URLSearchParams({ status: 'active', page: '0' });
      if (search.trim()) query.set('q', search.trim());
      const [studentsResponse, sessionsResponse] = await Promise.all([
        fetch(`/api/academy/admin/students/directory?${query}`, {
          credentials: 'include',
          cache: 'no-store',
        }),
        fetch('/api/academy/admin/sessions', { credentials: 'include', cache: 'no-store' }),
      ]);
      const [studentsResult, sessionsResult] = await Promise.all([
        studentsResponse.json(),
        sessionsResponse.json(),
      ]);
      if ([studentsResponse.status, sessionsResponse.status].some((status) => status === 401 || status === 403)) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!studentsResponse.ok) throw new Error(studentsResult.error || 'Could not load active students.');
      if (!sessionsResponse.ok) throw new Error(sessionsResult.error || 'Could not load Academy sessions.');
      const nextStudents = studentsResult.students || [];
      setStudents(nextStudents);
      setSessions(sessionsResult || []);
      setInvoiceForm((current) => ({
        ...current,
        studentId: nextStudents.some((student) => student.id === current.studentId)
          ? current.studentId
          : '',
        sessionId: current.sessionId ||
          sessionsResult.find((session) => session.is_current)?.id ||
          sessionsResult[0]?.id ||
          '',
      }));
    } catch (loadError) {
      setError(loadError.message || 'Could not load invoice options.');
    } finally {
      setStudentSearchLoading(false);
    }
  }, [router]);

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
      setRushpayAttempts(result.rushpayAttempts || []);
    } catch (loadError) {
      setError(loadError.message || 'Could not load payment submissions.');
    } finally {
      setLoading(false);
    }
  }, [router, statusFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadBillingOptions(); }, [loadBillingOptions]);

  async function searchStudents(event) {
    event.preventDefault();
    setError('');
    await loadBillingOptions(studentSearch);
  }

  async function issueManualInvoice(event) {
    event.preventDefault();
    setBillingSaving('manual');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(invoiceForm),
      });
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not issue this invoice.');
      const student = students.find((item) => item.id === invoiceForm.studentId);
      setNotice(`Invoice created for ${student ? `${student.firstName} ${student.lastName}` : 'the student'}. It is now available in the student fee portal.`);
      setInvoiceForm((current) => ({ ...current, title: '', amount: '', dueDate: '' }));
    } catch (issueError) {
      setError(issueError.message || 'Could not issue this invoice.');
    } finally {
      setBillingSaving('');
    }
  }

  async function issueCurrentSessionInvoices() {
    const currentSession = sessions.find((session) => session.is_current);
    if (!currentSession) {
      setError('Set an Academy session as current before issuing automatic tuition invoices.');
      return;
    }
    if (!window.confirm(
      `Issue the configured semester tuition (after scholarships) to currently enrolled students in ${currentSession.name}? Invoices will be due 30 days after issue.`
    )) return;

    setBillingSaving('automatic');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/admin/invoices/auto-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId: currentSession.id }),
      });
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        router.replace('/academy/admin/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not issue current-session invoices.');
      const reasons = Object.entries(result.skipReasons || {})
        .map(([reason, count]) => `${count} skipped: ${reason.replace(/_/g, ' ')}`)
        .join('; ');
      setNotice(
        `Current-session billing complete: ${result.created} invoice(s) created, ${result.existing} already existed, ${result.skipped} skipped.${reasons ? ` ${reasons}.` : ''}`
      );
    } catch (issueError) {
      setError(issueError.message || 'Could not issue current-session invoices.');
    } finally {
      setBillingSaving('');
    }
  }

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
          <h1>Invoices and payment review</h1>
          <p>Issue Academy invoices, review historical payment references, and monitor Moolre Mobile Money prompts.</p>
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
      <section className="ap-card ap-section">
        <h2>Issue an invoice</h2>
        <p className="ap-muted">
          Manually issue tuition or another fee to an active student. The invoice appears in the student fee portal after creation.
        </p>
        <form className="ap-form-grid" onSubmit={issueManualInvoice}>
          <label>Find active student
            <span className="ap-actions">
              <input
                className="ap-input"
                type="search"
                value={studentSearch}
                onChange={(event) => setStudentSearch(event.target.value)}
                placeholder="Name, student number, or email"
              />
              <button
                className="ap-button"
                type="button"
                disabled={studentSearchLoading}
                onClick={() => loadBillingOptions(studentSearch)}
              >
                {studentSearchLoading ? 'Searching…' : 'Search'}
              </button>
            </span>
          </label>
          <label>Student
            <select
              className="ap-select"
              value={invoiceForm.studentId}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, studentId: event.target.value }))}
              required
            >
              <option value="">Choose an active student</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.studentId} · {student.firstName} {student.lastName}
                </option>
              ))}
            </select>
            {!students.length && !studentSearchLoading && (
              <span className="ap-muted">No active students found. Search by name, student number, or email.</span>
            )}
          </label>
          <label>Academic session
            <select
              className="ap-select"
              value={invoiceForm.sessionId}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, sessionId: event.target.value }))}
              required
            >
              <option value="">Choose a session</option>
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.name}{session.is_current ? ' (current)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>Invoice type
            <select
              className="ap-select"
              value={invoiceForm.billingCategory}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, billingCategory: event.target.value }))}
            >
              <option value="tuition">Tuition</option>
              <option value="other">Additional fee</option>
            </select>
          </label>
          <label>Invoice title
            <input
              className="ap-input"
              maxLength={120}
              value={invoiceForm.title}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="e.g. Semester tuition"
              required
            />
          </label>
          <label>Amount (GHS)
            <input
              className="ap-input"
              type="number"
              min="0.01"
              max="999999999.99"
              step="0.01"
              value={invoiceForm.amount}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, amount: event.target.value }))}
              required
            />
          </label>
          <label>Due date
            <input
              className="ap-input"
              type="date"
              value={invoiceForm.dueDate}
              onChange={(event) => setInvoiceForm((current) => ({ ...current, dueDate: event.target.value }))}
              required
            />
          </label>
          <div className="ap-form-wide">
            <button className="ap-button ap-button-primary" type="submit" disabled={billingSaving === 'manual' || !students.length || !sessions.length}>
              {billingSaving === 'manual' ? 'Issuing…' : 'Issue invoice'}
            </button>
          </div>
        </form>
        <div className="ap-section">
          <h3>Automatic current-session tuition</h3>
          <p className="ap-muted">
            Creates one tuition invoice for each enrolled student using the semester fee after scholarship discounts, due 30 days after issue. Students without a configured balance are skipped.
          </p>
          <button
            className="ap-button"
            type="button"
            disabled={billingSaving === 'automatic' || !sessions.some((session) => session.is_current)}
            onClick={issueCurrentSessionInvoices}
          >
            {billingSaving === 'automatic' ? 'Issuing invoices…' : 'Issue missing invoices for current session'}
          </button>
        </div>
      </section>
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
      <section className="ap-section">
        <div className="ap-card-heading"><div><h2>RushPay activity</h2><p className="ap-muted">Recent RushPay checkout sessions and confirmed transactions.</p></div></div>
        {loading ? <p>Loading RushPay activity…</p> : rushpayAttempts.length ? (
          <div className="ap-stack">{rushpayAttempts.map((attempt) => (
            <article className="ap-card" key={attempt.id}>
              <div className="ap-card-heading"><div><h3>{attempt.invoice_title || 'Academy fee'} · {amount(attempt.amount)}</h3><p className="ap-muted">{attempt.first_name} {attempt.last_name} · {attempt.student_number} · {attempt.email}</p></div><span className={`ap-chip ${attempt.status === 'succeeded' ? 'ap-chip-active' : attempt.status === 'failed' ? 'ap-chip-pending' : 'ap-chip-neutral'}`}>{attempt.status}</span></div>
              <dl className="ap-defs"><div className="ap-def"><dt>Payment reference</dt><dd>{attempt.payment_reference}</dd></div><div className="ap-def"><dt>MITA reference</dt><dd>{attempt.external_ref}</dd></div>{attempt.transaction_id && <div className="ap-def"><dt>RushPay transaction</dt><dd>{attempt.transaction_id}</dd></div>}<div className="ap-def"><dt>Started</dt><dd>{displayDate(attempt.created_at)}</dd></div>{attempt.completed_at && <div className="ap-def"><dt>Completed</dt><dd>{displayDate(attempt.completed_at)}</dd></div>}</dl>
            </article>
          ))}</div>
        ) : <div className="ap-card ap-empty"><p>No RushPay payment requests yet.</p></div>}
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
