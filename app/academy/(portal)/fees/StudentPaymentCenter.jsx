'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const { academyInvoiceSnapshot } = require('../../../../lib/academy-invoice-snapshot');
const { isMoolreAttemptExpired } = require('../../../../lib/academy-payment-attempt');

function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

function amount(value) {
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function maskPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : '';
}

function isGhanaPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^0\d{9}$/.test(digits) || /^233\d{9}$/.test(digits) || /^\d{9}$/.test(digits);
}

function attemptStatusLabel(status) {
  if (status === 'otp_required') return 'Verification needed';
  if (status === 'initiating') return 'Starting';
  if (status === 'pending') return 'Awaiting approval';
  if (status === 'succeeded') return 'Payment received';
  if (status === 'failed') return 'Failed';
  return status || 'Unknown';
}

function attemptStatusClass(status) {
  if (status === 'succeeded') return 'ap-chip-active';
  if (status === 'failed') return 'ap-chip-pending';
  return 'ap-chip-neutral';
}

export default function StudentPaymentCenter({ invoices, student, onInvoiceChange }) {
  const router = useRouter();
  const invoiceStateRef = useRef(invoices);
  const onInvoiceChangeRef = useRef(onInvoiceChange);
  const [submissions, setSubmissions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [moolreAttempts, setMoolreAttempts] = useState([]);
  const [paymentGateway, setPaymentGateway] = useState('moolre');
  const [rushpayReady, setRushpayReady] = useState(null);
  const [invoiceId, setInvoiceId] = useState('');
  const [network, setNetwork] = useState('MTN');
  const [momoNumber, setMomoNumber] = useState(student?.phone || '');
  const [otpCodes, setOtpCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { invoiceStateRef.current = invoices; }, [invoices]);
  useEffect(() => { onInvoiceChangeRef.current = onInvoiceChange; }, [onInvoiceChange]);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const response = await fetch('/api/academy/student/payments', { credentials: 'include' });
      const result = await response.json();
      if (response.status === 401) {
        router.replace('/academy/login');
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load payment history.');
      if (Array.isArray(result.invoices)) {
        const changed = academyInvoiceSnapshot(invoiceStateRef.current) !== academyInvoiceSnapshot(result.invoices);
        invoiceStateRef.current = result.invoices;
        if (changed) onInvoiceChangeRef.current?.();
      }
      setSubmissions(result.submissions || []);
      setPayments(result.payments || []);
      setMoolreAttempts(result.moolreAttempts || []);
      setPaymentGateway(result.paymentGateway || 'moolre');
    } catch (loadError) {
      setError(loadError.message || 'Could not load payment history.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!moolreAttempts.some((attempt) => ['initiating', 'otp_required', 'pending'].includes(attempt.status))) return undefined;
    const timer = setInterval(() => load(true), 10000);
    return () => clearInterval(timer);
  }, [load, moolreAttempts]);

  const activeInvoiceIds = new Set(moolreAttempts
    .filter((attempt) => ['initiating', 'otp_required', 'pending', 'succeeded'].includes(attempt.status))
    .map((attempt) => attempt.invoice_id));
  const awaitingInvoiceIds = new Set(submissions
    .filter((submission) => submission.status === 'pending')
    .map((submission) => submission.invoice_id));
  const payableInvoices = invoices.filter((invoice) =>
    !invoice.paid && !activeInvoiceIds.has(invoice.id) && !awaitingInvoiceIds.has(invoice.id)
  );
  const selectedInvoiceId = payableInvoices.some((invoice) => invoice.id === invoiceId)
    ? invoiceId
    : payableInvoices[0]?.id || '';

  async function startPayment(event) {
    event.preventDefault();
    setSaving('start');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/student/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ invoiceId: selectedInvoiceId, network, momoNumber }),
      });
      const result = await response.json();
      if (!response.ok && response.status !== 202) {
        if (result.attempt) await load(true);
        throw new Error(result.error || 'Could not start the Mobile Money payment.');
      }
      if (result.gateway === 'rushpay') {
        setRushpayReady(result);
        setNotice('RushPay checkout is ready.');
        await load(true);
        return;
      }
      setNotice(result.message || 'Check your phone for the Mobile Money prompt.');
      await load(true);
    } catch (startError) {
      setError(startError.message || 'Could not start the Mobile Money payment.');
    } finally {
      setSaving('');
    }

    useEffect(() => {
      if (!rushpayReady) return undefined;
      const script = document.createElement('script');
      script.src = 'https://core.rushpay.cash/widget/payment-widget-v2.js';
      script.async = true;
      script.onload = () => {
        if (!window.RushPayV2) return;
        window.RushPayV2.openModal({
          widgetSessionToken: rushpayReady.widgetSessionToken,
          paymentReference: rushpayReady.paymentReference,
          callbackUrl: `${window.location.origin}/api/academy/payments/rushpay/callback`,
          onSuccess: () => {
            setNotice('RushPay payment received. Refreshing invoice status…');
            load(true);
          },
        });
      };
      document.body.appendChild(script);
      return () => script.remove();
    }, [rushpayReady, load]);
  }

  async function submitOtp(event, attempt) {
    event.preventDefault();
    setSaving(attempt.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/academy/student/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          attemptId: attempt.id,
          otpCode: otpCodes[attempt.id] || '',
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not verify the code.');
      setOtpCodes((current) => ({ ...current, [attempt.id]: '' }));
      setNotice(result.message || 'Approve the Mobile Money prompt on your phone.');
      await load(true);
    } catch (otpError) {
      setError(otpError.message || 'Could not verify the code.');
      await load(true);
    } finally {
      setSaving('');
    }
  }

  const activeSubmissions = submissions.filter((submission) => submission.status === 'pending');
  const hasValidMomoNumber = isGhanaPhone(momoNumber);

  return (
    <section className="ap-section">
      <div className="ap-card">
        <h2>Pay an invoice</h2>
        <p className="ap-muted">
          {paymentGateway === 'rushpay'
            ? 'RushPay checkout will open securely for this payment. The invoice is marked paid only after RushPay confirms the transaction.'
            : `Moolre will send a payment prompt to ${hasValidMomoNumber ? maskPhone(momoNumber) : 'the Ghanaian Mobile Money number you enter'}. Approve it on your phone; the invoice is marked paid only after Moolre confirms the transaction.`}
        </p>
        {error && <div className="ap-error" role="alert">{error}</div>}
        {notice && <div className="ap-success" role="status">{notice}</div>}
        {payableInvoices.length ? (
          <form className="ap-form-grid ap-payment-form" onSubmit={startPayment}>
            <label>Invoice
              <select
                className="ap-select"
                value={selectedInvoiceId}
                onChange={(event) => setInvoiceId(event.target.value)}
                required
              >
                {payableInvoices.map((invoice) => (
                  <option value={invoice.id} key={invoice.id}>
                    {invoice.title || 'Academy fee'} · {amount(invoice.amount)}
                  </option>
                ))}
              </select>
            </label>
            {paymentGateway === 'moolre' && <label>Mobile Money network
              <select className="ap-select" value={network} onChange={(event) => setNetwork(event.target.value)}>
                <option value="MTN">MTN Mobile Money</option>
                <option value="TELECEL">Telecel Cash</option>
                <option value="AT">AT Money</option>
              </select>
            </label>}
            {paymentGateway === 'moolre' && <label htmlFor="momo-number">Mobile Money number
              <input
                id="momo-number"
                className="ap-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="024 123 4567"
                value={momoNumber}
                onChange={(event) => setMomoNumber(event.target.value)}
                required
              />
            </label>}
            {paymentGateway === 'moolre' && <p className="ap-muted">Enter the Ghanaian number that should receive the payment prompt. You can use a number different from the one on your profile.</p>}
            {paymentGateway === 'moolre' && momoNumber && !hasValidMomoNumber && (
              <p className="ap-notice">Enter a valid Ghanaian Mobile Money number, such as 024 123 4567.</p>
            )}
            <button
              className="ap-button ap-button-primary"
              type="submit"
              disabled={saving === 'start' || (paymentGateway === 'moolre' && !hasValidMomoNumber)}
            >
              {saving === 'start' ? 'Starting checkout…' : paymentGateway === 'rushpay' ? 'Pay with RushPay' : 'Pay with Mobile Money'}
            </button>
          </form>
        ) : (
          <p className="ap-muted">
            {!invoices.length
              ? <>No invoice has been issued to your account yet. Configured program tuition is not payable until the Academy issues an invoice. <Link href="/academy/support">Contact Academy support</Link>.</>
              : invoices.some((invoice) => !invoice.paid)
                ? 'A payment request or earlier payment submission is already awaiting confirmation.'
                : 'There are no unpaid invoices to pay.'}
          </p>
        )}
      </div>

      <div className="ap-grid-2 ap-payment-history">
        <section>
          <h2>Mobile Money requests</h2>
          {loading ? <p>Loading payment history…</p> : moolreAttempts.length ? (
            <div className="ap-stack">
              {moolreAttempts.map((attempt) => (
                <article className="ap-card ap-payment-row" key={attempt.id}>
                  <div className="ap-card-heading">
                    <strong>{attempt.invoice_title || 'Academy fee'} · {amount(attempt.amount)}</strong>
                    <span className={`ap-chip ${attemptStatusClass(attempt.status)}`}>
                      {attemptStatusLabel(attempt.status)}
                    </span>
                  </div>
                  <p>{attempt.network} · Ref: {attempt.external_ref}</p>
                  <small>Started {displayDate(attempt.created_at)}</small>
                  {attempt.status === 'otp_required' && (
                    <form className="ap-form-grid" onSubmit={(event) => submitOtp(event, attempt)}>
                      <label htmlFor={`moolre-otp-${attempt.id}`}>SMS verification code</label>
                      <input
                        id={`moolre-otp-${attempt.id}`}
                        className="ap-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{1,12}"
                        maxLength={12}
                        value={otpCodes[attempt.id] || ''}
                        onChange={(event) => setOtpCodes((current) => ({
                          ...current,
                          [attempt.id]: event.target.value.replace(/\D/g, '').slice(0, 12),
                        }))}
                        required
                      />
                      <button className="ap-button ap-button-primary" type="submit" disabled={saving === attempt.id}>
                        {saving === attempt.id ? 'Verifying…' : 'Verify and continue'}
                      </button>
                    </form>
                  )}
                  {attempt.status === 'pending' && (
                    <p className="ap-muted">
                      {isMoolreAttemptExpired(attempt)
                        ? <>No confirmation has arrived after 10 minutes. Payment status is refreshing automatically. You can retry if no money was deducted; otherwise contact <Link href="/academy/support">Academy support</Link> before retrying.</>
                        : <>Approve the prompt on your phone. This status refreshes automatically. If no confirmation arrives within 10 minutes, the request will expire and the payment button will become available again.</>}
                    </p>
                  )}
                  {attempt.status === 'initiating' && isMoolreAttemptExpired(attempt) && (
                    <p className="ap-muted">
                      This request has not been confirmed after 10 minutes. Payment status is refreshing automatically. You can retry if no money was deducted; otherwise contact <Link href="/academy/support">Academy support</Link> before retrying.
                    </p>
                  )}
                  {attempt.failure_reason && (
                    <p className="ap-muted">
                      {attempt.failure_reason}
                      {attempt.status === 'succeeded' && <> <Link href="/academy/support">Contact Academy support</Link> before making another payment.</>}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : !loading ? <p className="ap-muted">No Mobile Money requests yet.</p> : null}
          {activeSubmissions.length > 0 && (
            <p className="ap-muted">
              An earlier payment reference is awaiting review. <Link href="/academy/support">Contact Academy support</Link> if it needs to be resolved.
            </p>
          )}
        </section>
        <section>
          <h2>Verified receipts</h2>
          {loading ? null : payments.length ? (
            <div className="ap-stack">
              {payments.map((payment) => (
                <article className="ap-card ap-payment-row" key={payment.id}>
                  <strong>{payment.invoice_title || 'Academy fee'} · {amount(payment.amount)}</strong>
                  <p>{payment.method} · {displayDate(payment.paid_at)}</p>
                  {payment.provider_transaction_id && <small>Moolre transaction: {payment.provider_transaction_id}</small>}
                  <a
                    className="ap-resource-link"
                    href={`/api/academy/student/payments/${encodeURIComponent(payment.id)}/receipt`}
                  >
                    Download receipt
                  </a>
                </article>
              ))}
            </div>
          ) : <p className="ap-muted">Verified payments and receipts will appear here.</p>}
        </section>
      </div>

      {submissions.length > 0 && (
        <section className="ap-section">
          <h2>Earlier payment references</h2>
          <p className="ap-muted">These are historical submissions from before direct Mobile Money prompts were enabled.</p>
          <div className="ap-stack">
            {submissions.map((submission) => (
              <article className="ap-card ap-payment-row" key={submission.id}>
                <div className="ap-card-heading">
                  <strong>{submission.invoice_title || 'Academy fee'}</strong>
                  <span className={`ap-chip ${submission.status === 'approved' ? 'ap-chip-active' : submission.status === 'rejected' ? 'ap-chip-pending' : 'ap-chip-neutral'}`}>
                    {submission.status}
                  </span>
                </div>
                <p>{submission.method} · Ref: {submission.reference}</p>
                <small>Submitted {displayDate(submission.submitted_at)}</small>
                {submission.review_note && <p className="ap-muted">Admin note: {submission.review_note}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
