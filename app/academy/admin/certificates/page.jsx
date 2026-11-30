export default function AcademyCertificatesAdminPage() {
  return (
    <main className="ap-main">
      <header className="ap-page-head">
        <h1>Certificates</h1>
        <p>New certificates are generated automatically using the Academy certificate design.</p>
      </header>
      <section className="ap-card ap-section">
        <h2>Academy certificate design</h2>
        <p className="ap-muted">
          New certificates include the student name, program, issue date, and a QR code for public verification.
          Certificate numbers remain internal and are not printed.
        </p>
        <a
          className="ap-link"
          href="/assets/academy/academy-certificate.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Preview certificate design
        </a>
      </section>
      <section className="ap-notice">
        <h2>Issue certificates</h2>
        <p>Open the student directory and use “Issue certificate” on an active student. Issuance is an explicit administrator decision.</p>
        <a className="ap-link" href="/academy/admin/students">Go to student directory</a>
      </section>
    </main>
  );
}
