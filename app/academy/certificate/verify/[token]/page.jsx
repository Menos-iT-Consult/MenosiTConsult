'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export default function VerifyCertificatePage() {
  const { token } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function verifyCertificate() {
      setResult(null);
      setError('');
      try {
        const response = await fetch(`/api/academy/certificates/verify/${encodeURIComponent(token)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Could not verify this certificate.');
        setResult(body);
      } catch (verifyError) {
        if (verifyError.name !== 'AbortError') {
          setError(verifyError.message || 'Could not verify this certificate.');
        }
      }
    }
    if (token) verifyCertificate();
    return () => controller.abort();
  }, [token]);

  return (
    <main className="ap-id-verification">
      <section className="ap-id-verification-card" aria-live="polite">
        <div className="ap-id-verification-mark" aria-hidden="true">M</div>
        <p className="ap-id-verification-eyebrow">MITA IT Academy</p>
        {error ? (
          <>
            <h1>Verification unavailable</h1>
            <p role="alert">{error}</p>
          </>
        ) : !result ? (
          <>
            <h1>Verifying certificate</h1>
            <p>Please wait while we check the Academy records.</p>
          </>
        ) : result.valid ? (
          <>
            <h1 className="is-verified">Certificate verified</h1>
            <p>This certificate matches an official MITA Academy record.</p>
            <dl>
              <div><dt>Name</dt><dd>{result.certificate.studentName}</dd></div>
              <div><dt>Program</dt><dd>{result.certificate.programName}</dd></div>
              <div><dt>Issue date</dt><dd>{result.certificate.issueDate}</dd></div>
            </dl>
          </>
        ) : (
          <>
            <h1 className="is-unverified">Certificate not verified</h1>
            <p>This code is invalid or does not match an issued certificate.</p>
          </>
        )}
        <Link href="/academy" className="ap-link">MITA IT Academy</Link>
      </section>
    </main>
  );
}
