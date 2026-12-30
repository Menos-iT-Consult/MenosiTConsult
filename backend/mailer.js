/**
 * Contact-form mailer — sends two branded emails per submission:
 *   1. CUSTOMER  — confirmation with their details + what happens next
 *   2. ADMIN     — new-lead alert, reply-to the customer
 *
 * SMTP is read lazily from env (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS).
 * If it isn't configured, sendContactEmails() reports ok:false for both and
 * the contact route still succeeds — the enquiry is persisted regardless.
 *
 * Recipient and contact copy come from RECIPIENT_EMAIL and the
 * admin-maintained "contact" setting (Admin → Settings).
 */
const nodemailer = require('nodemailer');
const db = require('./db');

const SITE_URL = (process.env.SITE_URL || 'https://menositconsult.com').replace(/\/$/, '');
const DEFAULT_MAIN_SMTP_FROM = 'support@menositconsult.com';

function getMainFromAddress() {
  return String(process.env.SMTP_FROM || DEFAULT_MAIN_SMTP_FROM).trim();
}

// ── transport (lazy, cached) ───────────────────────────────────────────────
let _transporter = null;
let _academyTransporter = null;
function getTransporter() {
  if (_transporter) return _transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  _transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return _transporter;
}

function getAcademyTransporter() {
  if (_academyTransporter) return _academyTransporter;
  const { ACADEMY_SMTP_HOST, ACADEMY_SMTP_PORT, ACADEMY_SMTP_USER, ACADEMY_SMTP_PASS } = process.env;
  if (!ACADEMY_SMTP_HOST || !ACADEMY_SMTP_USER || !ACADEMY_SMTP_PASS) return null;
  _academyTransporter = nodemailer.createTransport({
    host: ACADEMY_SMTP_HOST,
    port: Number(ACADEMY_SMTP_PORT) || 587,
    secure: Number(ACADEMY_SMTP_PORT) === 465,
    auth: { user: ACADEMY_SMTP_USER, pass: ACADEMY_SMTP_PASS },
  });
  return _academyTransporter;
}

// ── who receives the admin alert / what contact copy to show ──────────────
// RECIPIENT_EMAIL first, then the admin-maintained contact email from
// Settings, then the configured public sender address.
async function resolveContactContext() {
  const ctx = { email: null, phone: '', whatsapp: '', location: '' };
  try {
    const s = await db.getSetting('contact');
    if (s && typeof s === 'object') {
      if (typeof s.email === 'string' && s.email.trim()) ctx.email = s.email.trim();
      ctx.phone = typeof s.phone === 'string' ? s.phone.trim() : '';
      ctx.whatsapp = typeof s.whatsapp === 'string' ? s.whatsapp.trim() : '';
      ctx.location = typeof s.location === 'string' ? s.location.trim() : '';
    }
  } catch (_) { /* DB not available — fall through to env defaults */ }
  const fromEnv = (process.env.RECIPIENT_EMAIL || '').trim();
  if (fromEnv) ctx.email = fromEnv;
  if (!ctx.email) ctx.email = getMainFromAddress() || null;
  return ctx;
}

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function brandedBroadcastHtml({ subject, message, name, portalUrl }) {
  const safeSubject = esc(subject);
  const safeMessage = esc(message).replace(/\r?\n/g, '<br>');
  const safeName = esc(name || 'there');
  const safePortalUrl = esc(portalUrl || SITE_URL);
  return `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#eef4f8;font-family:Arial,sans-serif;color:#102033">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-radius:16px;overflow:hidden;background:#fff;border:1px solid #dce7ef">
      <tr><td align="center" style="padding:28px;background:linear-gradient(135deg,#0878ae,#005b8c)">
        <img src="${esc(SITE_URL)}/assets/logo-black.png" alt="Menos iT Consult" width="68" height="68" style="display:block;width:68px;height:68px;border-radius:10px;border:3px solid rgba(255,255,255,.35);margin:0 auto 12px">
        <div style="color:#fff;font-size:20px;font-weight:700">Menos iT Consult</div>
      </td></tr>
      <tr><td style="padding:34px 32px">
        <h1 style="margin:0 0 16px;font-size:23px;color:#102033">${safeSubject}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.75;color:#334155">Hello ${safeName},</p>
        <div style="font-size:15px;line-height:1.8;color:#334155">${safeMessage}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0"><tr><td bgcolor="#0878ae" style="border-radius:8px"><a href="${safePortalUrl}" style="display:inline-block;padding:12px 24px;color:#fff;text-decoration:none;font-size:14px;font-weight:700">Open your portal</a></td></tr></table>
      </td></tr>
      <tr><td align="center" style="padding:18px 24px;border-top:1px solid #e2e8f0;background:#f8fafc;color:#64748b;font-size:12px">Menos iT Consult · <a href="${esc(SITE_URL)}" style="color:#64748b">${esc(SITE_URL.replace('https://', ''))}</a></td></tr>
    </table>
  </td></tr></table></body></html>`;
}

function row(label, value) {
  return `<tr><td style="padding:8px 0;font-size:13px;color:#64748b;width:140px">${label}</td><td style="padding:8px 0;font-weight:600">${value}</td></tr>`;
}

function waLink(ctx) {
  return ctx.whatsapp ? `https://wa.me/${ctx.whatsapp.replace(/[^\d]/g, '')}` : '';
}

// ── email 1: customer confirmation ─────────────────────────────────────────
function customerEmail(sub, ctx) {
  const firstName = esc(sub.name.split(' ')[0] || sub.name);
  const wa = waLink(ctx);
  const subject = "We've received your message — Menos iT Consult";
  const html = `
  <div style="font-family:Inter,system-ui,Segoe UI,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;background:#f1f5f9;padding:24px 12px">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
      <div style="background:linear-gradient(135deg,#0077b6,#005b8c);padding:30px 32px;text-align:center">
        <img src="${SITE_URL}/assets/logo-black.png" alt="Menos iT Consult" width="64" height="64" style="width:64px;height:64px;border-radius:8px;border:3px solid rgba(255,255,255,.35);display:inline-block"/>
        <p style="color:#ffffff;margin:12px 0 0;font-size:19px;font-weight:700;letter-spacing:.2px">Menos <span style="color:#b8e6fc">iT</span> Consult</p>
      </div>
      <div style="padding:32px">
        <h2 style="margin:0 0 10px;font-size:21px">Thanks, ${firstName}! 👋</h2>
        <p style="margin:0 0 22px;line-height:1.7;font-size:15px;color:#334155">
          We've received your message. Here's a copy of the enquiry you submitted:
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:18px 20px">
          <table style="width:100%;border-collapse:collapse">
            ${row('Name', esc(sub.name))}
            ${row('Email', `<a href="mailto:${esc(sub.email)}" style="color:#0077b6">${esc(sub.email)}</a>`)}
            ${sub.phone ? row('Phone', esc(sub.phone)) : ''}
            ${sub.service ? row('Service', esc(sub.service)) : ''}
          </table>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0"/>
          <p style="font-size:13px;color:#64748b;margin:0 0 8px">Your message</p>
          <p style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:0;line-height:1.7;font-size:14px">${esc(sub.message).replace(/\n/g, '<br>')}</p>
        </div>
        <p style="margin:24px 0 10px;font-size:14px;font-weight:700">Your enquiry</p>
        <ol style="margin:0;padding-left:20px;color:#334155;font-size:14px;line-height:2">
          <li>If we need more information, we may contact you using the details you provided.</li>
          ${wa ? '<li>You can also contact us on WhatsApp below.</li>' : ''}
        </ol>
        ${wa ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px auto 4px"><tr>
          <td bgcolor="#0077b6" style="border-radius:8px">
            <a href="${wa}" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px">Chat on WhatsApp</a>
          </td>
        </tr></table>` : ''}
        <p style="margin:26px 0 0;font-size:13px;color:#94a3b8;text-align:center">
          Didn't submit this form? You can ignore this email — or
          <a href="mailto:${esc(ctx.email || getMainFromAddress())}" style="color:#0077b6">let us know</a>.
        </p>
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 32px;text-align:center">
        <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.8">
          ${esc(ctx.location || 'Accra, Greater Accra Region, Ghana')}<br/>
          ${ctx.phone ? `${esc(ctx.phone)} · ` : ''}<a href="${SITE_URL}" style="color:#64748b">${SITE_URL.replace('https://', '')}</a>
        </p>
      </div>
    </div>
  </div>`;
  const text = [
    `Thanks, ${sub.name.split(' ')[0] || sub.name}!`,
    '',
    "We've received your message.",
    '',
    `Name: ${sub.name}`,
    `Email: ${sub.email}`,
    sub.phone ? `Phone: ${sub.phone}` : '',
    sub.service ? `Service: ${sub.service}` : '',
    '',
    'Your message:',
    sub.message,
    '',
    wa ? `WhatsApp us: ${wa}` : '',
    SITE_URL,
  ].filter(Boolean).join('\n');
  return { subject, html, text };
}

// ── email 2: admin alert ───────────────────────────────────────────────────
function adminEmail(sub) {
  const subject = `New enquiry from ${sub.name}`;
  const html = `
  <div style="font-family:Inter,system-ui,sans-serif;max-width:600px;margin:0 auto;color:#0f172a">
    <div style="background:#0077b6;padding:28px 32px;border-radius:12px 12px 0 0">
      <h2 style="color:#fff;margin:0;font-size:20px">New Contact Form Submission</h2>
      <p style="color:#b8e6fc;margin:4px 0 0;font-size:14px">Menos iT Consult Website</p>
    </div>
    <div style="background:#f8fafc;padding:32px;border-radius:0 0 12px 12px;border:1px solid #e2e8f0;border-top:none">
      <table style="width:100%;border-collapse:collapse">
        ${row('Name', esc(sub.name))}
        ${row('Email', `<a href="mailto:${esc(sub.email)}" style="color:#0077b6">${esc(sub.email)}</a>`)}
        ${sub.phone ? row('Phone', esc(sub.phone)) : ''}
        ${sub.service ? row('Service', esc(sub.service)) : ''}
        ${sub.source ? row('Found us via', esc(sub.source)) : ''}
      </table>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0"/>
      <p style="font-size:13px;color:#64748b;margin:0 0 8px">Message</p>
      <p style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:0;line-height:1.7;font-size:15px">${esc(sub.message).replace(/\n/g, '<br>')}</p>
      <p style="margin:24px 0 0;font-size:13px;color:#94a3b8">Reply directly to this email to respond to ${esc(sub.name.split(' ')[0] || sub.name)}. A confirmation copy was also sent to the customer.</p>
    </div>
  </div>`;
  const text = [
    'New contact form submission:',
    '',
    `Name: ${sub.name}`,
    `Email: ${sub.email}`,
    sub.phone ? `Phone: ${sub.phone}` : '',
    sub.service ? `Service: ${sub.service}` : '',
    sub.source ? `Source: ${sub.source}` : '',
    '',
    sub.message,
  ].filter(Boolean).join('\n');
  return { subject, html, text };
}

// ── send both (parallel; one failing must not block the other) ─────────────
async function sendContactEmails(sub) {
  const result = {
    configured: !!getTransporter(),
    recipient: null,
    admin:    { ok: false, error: '' },
    customer: { ok: false, error: '' },
  };
  const transporter = getTransporter();
  if (!transporter) {
    result.admin.error = result.customer.error = 'SMTP not configured';
    return result;
  }
  const ctx = await resolveContactContext();
  result.recipient = ctx.email;

  const from = `"Menos iT Consult" <${getMainFromAddress()}>`;
  const customer = customerEmail(sub, ctx);
  const admin = adminEmail(sub);

  const jobs = [
    transporter.sendMail({
      from,
      to: sub.email,
      subject: customer.subject,
      html: customer.html,
      text: customer.text,
    }).then(
      () => { result.customer.ok = true; },
      (err) => {
        result.customer.error = err && err.message ? err.message : String(err);
        console.error('Customer email error:', err);
      }
    ),
    transporter.sendMail({
      from,
      to: ctx.email,
      replyTo: sub.email,
      subject: admin.subject,
      html: admin.html,
      text: admin.text,
    }).then(
      () => { result.admin.ok = true; },
      (err) => {
        result.admin.error = err && err.message ? err.message : String(err);
        console.error('Admin email error:', err);
      }
    ),
  ];
  await Promise.all(jobs);
  return result;
}

async function sendCareerApplicationConfirmation(application, transport = undefined) {
  let transporter;
  try {
    transporter = transport === undefined ? getTransporter() : transport;
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    console.error('Career application confirmation email setup error:', error);
    return { configured: false, ok: false, error: message };
  }
  if (!transporter) {
    return { configured: false, ok: false, error: 'SMTP not configured' };
  }

  const name = String(application.name || '').trim();
  const firstName = name.split(/\s+/)[0] || 'Applicant';
  const postingTitle = String(application.postingTitle || 'the opportunity')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim();
  const subject = `Application received: ${postingTitle} — Menos iT Consult`;
  const greeting = `Hello ${firstName},`;
  const text = [
    greeting,
    '',
    `Thank you for applying for ${postingTitle} at Menos iT Consult.`,
    'We have received your application. Our team will review it and contact you if there is an update.',
    '',
    'This email confirms receipt only; it is not an offer of employment or internship.',
    '',
    SITE_URL,
  ].join('\n');
  const html = `
  <div style="font-family:Inter,system-ui,Segoe UI,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;background:#f1f5f9;padding:24px 12px">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
      <div style="background:linear-gradient(135deg,#0077b6,#005b8c);padding:26px 32px;text-align:center">
        <p style="color:#ffffff;margin:0;font-size:19px;font-weight:700">Menos <span style="color:#b8e6fc">iT</span> Consult</p>
      </div>
      <div style="padding:32px">
        <h2 style="margin:0 0 14px;font-size:21px">${esc(greeting)}</h2>
        <p style="margin:0 0 16px;line-height:1.7;font-size:15px;color:#334155">
          Thank you for applying for <strong>${esc(postingTitle)}</strong> at Menos iT Consult.
          We have received your application. Our team will review it and contact you if there is an update.
        </p>
        <p style="margin:0;line-height:1.7;font-size:13px;color:#64748b">
          This email confirms receipt only; it is not an offer of employment or internship.
        </p>
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 32px;text-align:center">
        <a href="${SITE_URL}" style="color:#64748b;font-size:12px">${esc(SITE_URL.replace('https://', ''))}</a>
      </div>
    </div>
  </div>`;

  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to: application.email,
      subject,
      text,
      html,
    });
    return { configured: true, ok: true, error: '' };
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    console.error('Career application confirmation email error:', error);
    return { configured: true, ok: false, error: message };
  }
}

// ── newsletter tip broadcast (Admin > Newsletter > "Send Email Tip") ───────
function tipEmail({ subject, message }, ctx) {
  const paragraphs = esc(message)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.75;font-size:15px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
  const wa = waLink(ctx);
  const contactLine = [
    ctx.email ? `&#9993; ${esc(ctx.email)}` : '',
    ctx.phone ? `&nbsp;&middot;&nbsp; ${esc(ctx.phone)}` : '',
    wa ? `&nbsp;&middot;&nbsp; <a href="${wa}" style="color:#0077b6">WhatsApp us</a>` : '',
  ].filter(Boolean).join(' ');
  const html = `
  <div style="font-family:Inter,system-ui,Segoe UI,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;background:#f1f5f9;padding:24px 12px">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
      <div style="background:linear-gradient(135deg,#0077b6,#005b8c);padding:30px 32px;text-align:center">
        <img src="${SITE_URL}/assets/logo-black.png" alt="Menos iT Consult" width="64" height="64" style="width:64px;height:64px;border-radius:8px;display:block;margin:0 auto 10px"/>
        <h1 style="color:#fff;margin:0;font-size:20px">IT Tip &mdash; Menos iT Consult</h1>
        <p style="color:#b8e6fc;margin:6px 0 0;font-size:13px">Practical tech advice for your business</p>
      </div>
      <div style="padding:32px">
        <h2 style="margin:0 0 18px;font-size:19px;color:#0f172a">${esc(subject)}</h2>
        ${paragraphs}
        <a href="${SITE_URL}" style="display:inline-block;background:#0077b6;color:#fff;text-decoration:none;padding:12px 26px;border-radius:10px;font-weight:600;font-size:14px;margin-top:6px">Visit Menos iT Consult</a>
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 32px;font-size:12px;color:#94a3b8">
        <p style="margin:0 0 6px">Need help implementing this tip? We're one message away.</p>
        <p style="margin:0">${contactLine}</p>
        <p style="margin:10px 0 0">You're receiving this because you subscribed at ${SITE_URL.replace(/^https?:\/\//, '')}. Reply with "STOP" to unsubscribe.</p>
      </div>
    </div>
  </div>`;
  const text = [
    subject,
    '',
    message,
    '',
    '-- Menos iT Consult',
    [ctx.email, ctx.phone].filter(Boolean).join(' | '),
    SITE_URL,
    '',
    'You are receiving this because you subscribed at ' + SITE_URL.replace(/^https?:\/\//, '') + '. Reply "STOP" to unsubscribe.',
  ].join('\n');
  return { html, text };
}

// Replaces newsletter placeholders with a subscriber's own data. Unused/unknown
// tokens are left empty (and invisible) rather than breaking the email.
function personalize(str, sub) {
  const map = {
    '{{firstName}}': sub.firstName || '',
    '{{lastName}}':  sub.lastName || '',
    '{{fullName}}':  sub.fullName || '',
    '{{email}}':     sub.email || '',
  };
  return String(str == null ? '' : str).replace(
    /\{\{(firstName|lastName|fullName|email)\}\}/gi,
    (m) => map[m.toLowerCase()] || ''
  );
}

// Sends the tip to every subscriber (or just the admin when testOnly).
// Batched 5-at-a-time so Gmail/SMTP rate limits are respected; one bad
// address never aborts the rest. Returns per-recipient success counts.
// Subject + message may contain per-recipient variables ({{firstName}},
// {{lastName}}, {{fullName}}, {{email}}) — each subscriber gets their own.
async function sendTipEmails({ subject, message, testOnly = false }) {
  const result = {
    configured: !!getTransporter(),
    testOnly: !!testOnly,
    testRecipient: null,
    total: 0, sent: 0, failed: 0, errors: [],
  };
  const transporter = getTransporter();
  if (!transporter) { result.error = 'SMTP not configured'; return result; }
  const ctx = await resolveContactContext();

  let recipients;
  if (result.testOnly) {
    // Test send uses the contact email with generic name placeholders.
    recipients = [{ email: ctx.email, firstName: '', lastName: '' }];
    result.testRecipient = ctx.email;
  } else {
    try {
      recipients = await db.getSubscribers(); // full objects incl. name
    } catch (err) {
      result.error = err && err.noDb ? err.message : 'Could not load subscribers.';
      return result;
    }
  }
  recipients = recipients.filter((s) => s && s.email);
  if (!recipients.length) { result.error = 'No recipients'; return result; }
  result.total = recipients.length;

  const from = `"Menos iT Consult" <${getMainFromAddress()}>`;
  const BATCH = 5;
  for (let i = 0; i < recipients.length; i += BATCH) {
    await Promise.all(recipients.slice(i, i + BATCH).map((sub) => {
      const fullName = [sub.firstName, sub.lastName].filter(Boolean).join(' ').trim();
      const person = { firstName: sub.firstName, lastName: sub.lastName, fullName, email: sub.email };
      const subj = personalize(subject, person);
      const content = tipEmail({ subject: subj, message: personalize(message, person) }, ctx);
      return transporter.sendMail({
        from,
        to: sub.email,
        subject: subj,
        html: content.html,
        text: content.text,
      }).then(
        () => { result.sent++; },
        (err) => {
          result.failed++;
          result.errors.push({ to: sub.email, error: err && err.message ? err.message : String(err) });
          console.error(`Tip email error [${sub.email}]:`, err && err.message ? err.message : err);
        }
      );
    }));
  }
  return result;
}

// ── welcome email for new subscribers ────────────────────────────────────────
function welcomeEmail(sub, ctx = {}) {
  const firstName = esc(sub.firstName || sub.email ? (sub.firstName || '').trim().split(' ')[0] : '');
  const phone = typeof ctx.phone === 'string' ? ctx.phone.trim() : '';
  const subject = "Welcome! You're on the Menos iT list 🎉";
  const html = `
    <div style="font-family:Inter,system-ui,Segoe UI,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;background:#f1f5f9;padding:24px 12px">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
        <div style="background:linear-gradient(135deg,#0077b6,#005b8c);padding:30px 32px;text-align:center">
          <img src="${SITE_URL}/assets/logo-black.png" alt="Menos iT Consult" width="64" height="64" style="width:64px;height:64px;border-radius:8px;border:3px solid rgba(255,255,255,.35);display:inline-block"/>
          <p style="color:#ffffff;margin:12px 0 0;font-size:19px;font-weight:700;letter-spacing:.2px">Menos <span style="color:#b8e6fc">iT</span> Consult</p>
        </div>
        <div style="padding:32px">
          <h2 style="margin:0 0 10px;font-size:21px">${firstName ? `Welcome aboard, ${firstName}! 👋` : 'Thanks for subscribing!'}</h2>
          <p style="margin:0 0 22px;line-height:1.7;font-size:15px;color:#334155">
            You're now on our list. You'll get a periodic email with practical IT tips
            and insights to help your business stay secure and productive.
          </p>
          <p style="margin:0 0 16px;line-height:1.7;font-size:15px;color:#334155">
            You can unsubscribe at any time using the link at the bottom of every email — no questions asked.
          </p>
          <p style="margin:30px 0 10px;font-size:15px;font-weight:700">What to expect</p>
          <ul style="margin:0 0 20px;padding-left:20px;color:#334155;font-size:14px;line-height:1.7">
            <li>Email roughly once or twice a month — never spam.</li>
            <li>Real, actionable tips (not jargon-filled marketing).</li>
            <li>No third-party sharing of your email address.</li>
          </ul>
          <a href="${SITE_URL}/blog" style="display:inline-block;background:#0077b6;color:#fff;text-decoration:none;padding:12px 26px;border-radius:10px;font-weight:600;font-size:14px">Browse the blog</a>
        </div>
        <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 32px;text-align:center">
          <p style="margin:0;font-size:12px;color:#94a3b8">
            Menos iT Consult · Accra, Greater Accra Region, Ghana${phone ? ` · ${esc(phone)}` : ''}
          </p>
        </div>
      </div>
    </div>`;
  const text = [
    "Welcome to Menos iT Consult!",
    "",
    "You're now on our list and will receive practical IT tips every now and then.",
    "You can unsubscribe at any time — link is in every email.",
    "",
    "Browse our blog: " + SITE_URL + "/blog",
    "",
    `Menos iT Consult | Accra, Ghana${phone ? ` | ${phone}` : ''}`,
  ].join("\n");
  return { subject, html, text };
}

// Sends the welcome email to a single new subscriber. Non-blocking — failures
// are logged but never break the subscription flow.
async function sendWelcomeEmail(sub) {
  const result = { sent: false, error: '' };
  const transporter = getTransporter();
  if (!transporter) { result.error = 'SMTP not configured'; return result; }
  const mail = welcomeEmail(sub, await resolveContactContext());
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to: sub.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    result.sent = true;
  } catch (err) {
    result.error = err && err.message ? err.message : String(err);
        console.error('Welcome email error [' + sub.email + ']:', result.error);
  }
  return result;
}

function escapeEmailHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function academyNotificationHtml(subject, message, audienceType = 'students') {
  const siteUrl = new URL(
    process.env.ACADEMY_SITE_URL || 'https://academy.menositconsult.com'
  ).origin;
  const isTutor = audienceType === 'tutors';
  const portalUrl = new URL(isTutor ? '/instructor/dashboard' : '/student', siteUrl).toString();
  const portalLabel = isTutor ? 'Open instructor portal' : 'Open student portal';
  const logoUrl = new URL('/assets/academy-logo-white.png', siteUrl).toString();
  const safeSubject = escapeEmailHtml(subject);
  const safeMessage = escapeEmailHtml(message).replace(/\r?\n/g, '<br>');
  const safePortalUrl = escapeEmailHtml(portalUrl);
  const safeLogoUrl = escapeEmailHtml(logoUrl);

  return `<!doctype html>
  <html>
    <body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
      <div style="display:none;max-height:0;overflow:hidden;opacity:0">${safeSubject}</div>
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse">
        <tr><td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="width:100%;max-width:600px;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#ffffff">
            <tr>
              <td align="center" bgcolor="#0077b6" style="padding:24px;background:#0077b6">
                <img src="${safeLogoUrl}" alt="MITA Academy" width="58" height="58" style="display:block;width:58px;height:58px;object-fit:contain;margin:0 auto 10px">
                <p style="margin:0;color:#ffffff;font-size:19px;font-weight:700">MITA Academy</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px">
                <h1 style="margin:0 0 18px;font-size:22px;line-height:1.35;color:#0f172a">${safeSubject}</h1>
                <p style="margin:0;color:#334155;font-size:15px;line-height:1.8">${safeMessage}</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0">
                  <tr><td bgcolor="#0077b6" style="border-radius:8px">
                    <a href="${safePortalUrl}" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700">${portalLabel}</a>
                  </td></tr>
                </table>
                <p style="margin:26px 0 0;color:#64748b;font-size:13px;line-height:1.6">If you did not expect this message, please contact the Academy at <a href="mailto:academy@menositconsult.com" style="color:#0077b6">academy@menositconsult.com</a>.</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 24px;border-top:1px solid #e2e8f0;background:#f8fafc;color:#64748b;font-size:12px">
                MITA Academy · <a href="${safePortalUrl}" style="color:#64748b">${escapeEmailHtml(new URL(siteUrl).host)}</a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </body>
  </html>`;
}

async function sendInstructorInvitationEmail({ to, name, setupUrl }) {
  const transporter = getAcademyTransporter();
  if (!transporter) return { ok: false, error: 'Academy SMTP is not configured.' };

  const safeName = escapeEmailHtml(name);
  const safeUrl = escapeEmailHtml(setupUrl);
  await transporter.sendMail({
    from: `"MITA Academy" <${process.env.ACADEMY_SMTP_FROM || 'academy@menositconsult.com'}>`,
    to,
    subject: 'Set up your MITA Academy instructor account',
    text: `Hello ${name},\n\nAn Academy administrator invited you to become an instructor. Set up your account within 7 days:\n${setupUrl}\n\nIf you were not expecting this invitation, you can ignore this email.`,
    html: `<p>Hello ${safeName},</p><p>An Academy administrator invited you to become an instructor.</p><p><a href="${safeUrl}">Set up your account</a>. This link expires in 7 days and can only be used once.</p><p>If you were not expecting this invitation, you can ignore this email.</p>`,
  });
  return { ok: true };
}

async function sendStaffPortalInvitationEmail({ to, name, setupUrl, transporter = getTransporter() }) {
  if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to,
      subject: 'Set up your Menos iT Consult staff account',
      text: `Hello ${name},\n\nAn administrator created a staff portal account for you. Set your password within 7 days:\n${setupUrl}\n\nIf you were not expecting this invitation, please contact your administrator.`,
      html: `<p>Hello ${safeName},</p><p>An administrator created a Menos iT Consult staff portal account for you.</p><p><a href="${safeUrl}">Set your password and activate your account</a>. This one-time link expires in 7 days.</p><p>If you were not expecting this invitation, please contact your administrator.</p>`,
    });
    return { ok: true, error: '' };
  } catch (error) {
    console.error('Staff portal invitation email error:', error);
    return { ok: false, error: error?.message || String(error) };
  }
}

async function sendStaffTaskAssignmentEmail({
  to,
  name,
  task,
  portalUrl,
  transporter = getTransporter(),
}) {
  if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
  const safeName = esc(name);
  const safeTitle = esc(task.title);
  const safeDescription = esc(task.description).replace(/\n/g, '<br>');
  const safePortalUrl = esc(portalUrl);
  const dueText = task.dueDate ? `Due date: ${task.dueDate}` : 'No due date was set.';
  const subjectTitle = String(task.title || 'New task').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to,
      subject: `New task assigned: ${subjectTitle}`,
      text: [
        `Hello ${name},`,
        '',
        'An administrator assigned a task to you:',
        task.title,
        '',
        task.description,
        '',
        dueText,
        '',
        `View your tasks: ${portalUrl}`,
      ].join('\n'),
      html: `<p>Hello ${safeName},</p><p>An administrator assigned a task to you:</p><h2>${safeTitle}</h2><p>${safeDescription}</p><p>${esc(dueText)}</p><p><a href="${safePortalUrl}">Open your staff portal</a></p>`,
    });
    return { ok: true, error: '' };
  } catch (error) {
    console.error('Staff task assignment email error:', error);
    return { ok: false, error: error?.message || String(error) };
  }
}

async function sendStaffPortalNotificationEmail({
  to,
  name,
  title,
  message,
  portalUrl,
  transporter = getTransporter(),
}) {
  if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
  const safeName = esc(name || 'there');
  const safeMessage = esc(message || '').replace(/\n/g, '<br>');
  const safeUrl = esc(portalUrl);
  const subject = String(title || 'Staff portal update').replace(/[\r\n]/g, ' ').trim();
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to,
      subject,
      text: `Hello ${name || 'there'},\n\n${message || ''}\n\nOpen your staff portal: ${portalUrl}`,
      html: `<p>Hello ${safeName},</p><p>${safeMessage}</p><p><a href="${safeUrl}">Open your staff portal</a></p>`,
    });
    return { ok: true, error: '' };
  } catch (error) {
    console.error('Staff portal notification email error:', error);
    return { ok: false, error: error?.message || String(error) };
  }
}

async function sendInternPortalInvitationEmail({ to, name, setupUrl, transporter = getTransporter() }) {
    if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
    try {
      await transporter.sendMail({
        from: `"Menos iT Consult" <${getMainFromAddress()}>`,
        to,
        subject: 'Set up your Menos iT Consult intern account',
        text: `Hello ${name},\n\nAn administrator created an intern portal account for you. Set your password within 7 days:\n${setupUrl}\n\nIf you were not expecting this invitation, please contact your administrator.`,
        html: brandedBroadcastHtml({
          subject: 'Set up your intern account',
          message: 'An administrator created an intern portal account for you. Use the button below to set your password within 7 days.',
          name,
          portalUrl: setupUrl,
        }),
      });
      return { ok: true, error: '' };
    } catch (error) {
      console.error('Intern portal invitation email error:', error);
      return { ok: false, error: error?.message || String(error) };
    }
  }

async function sendBrandedBroadcastEmail({ to, name, subject, message, portalUrl, transporter = getTransporter() }) {
    if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
    const safeSubject = String(subject || 'Menos iT Consult update').replace(/[\r\n]+/g, ' ').trim();
    const safeMessage = String(message || '').trim();
    if (!safeMessage) return { ok: false, error: 'Email message is required.' };
    try {
      await transporter.sendMail({
        from: `"Menos iT Consult" <${getMainFromAddress()}>`,
        to,
        subject: safeSubject,
        text: `Hello ${name || 'there'},\n\n${safeMessage}\n\nOpen your portal: ${portalUrl || SITE_URL}`,
        html: brandedBroadcastHtml({ subject: safeSubject, message: safeMessage, name, portalUrl: portalUrl || SITE_URL }),
      });
      return { ok: true, error: '' };
    } catch (error) {
      console.error('Branded broadcast email error:', error);
      return { ok: false, error: error?.message || String(error) };
    }
}

async function sendRecruiterPortalInvitationEmail({ to, name, setupUrl, transporter = getTransporter() }) {
  if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to,
      subject: 'Set up your Menos iT Consult recruiter account',
      text: `Hello ${name},\n\nAn administrator created a recruiter portal account for you. Set your password within 7 days:\n${setupUrl}\n\nIf you were not expecting this invitation, contact your administrator.`,
      html: brandedBroadcastHtml({
        subject: 'Set up your recruiter account',
        message: 'An administrator created a recruiter portal account for you. Use the button below to set your password within seven days.',
        name,
        portalUrl: setupUrl,
      }),
    });
    return { ok: true, error: '' };
  } catch (error) {
    console.error('Recruiter portal invitation email error:', error);
    return { ok: false, error: error?.message || String(error) };
}
}

async function sendPortalPasswordResetEmail({ to, name, resetUrl, portalLabel, transporter = getTransporter() }) {
  if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
  try {
    await transporter.sendMail({
      from: `"Menos iT Consult" <${getMainFromAddress()}>`,
      to,
      subject: `Reset your Menos iT Consult ${portalLabel} password`,
      text: `Hello ${name},\n\nUse this one-time link to reset your ${portalLabel} portal password. It expires in 1 hour:\n${resetUrl}\n\nIf you did not request this reset, ignore this email.`,
      html: brandedBroadcastHtml({
        subject: 'Reset your password',
        message: `Use the button below to reset your ${portalLabel} portal password. This one-time link expires in 1 hour.`,
        name,
        portalUrl: resetUrl,
      }),
    });
    return { ok: true, error: '' };
  } catch (error) {
    console.error('Portal password reset email error:', error);
    return { ok: false, error: error?.message || String(error) };
  }
}

async function sendApplicantInterviewScheduledEmail({
    to,
    name,
    postingTitle,
    scheduledAt,
    interviewer,
    location,
    notes,
    transporter = getTransporter(),
  }) {
    if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
    const interviewDate = new Date(scheduledAt);
    if (Number.isNaN(interviewDate.getTime())) return { ok: false, error: 'Invalid interview date.' };
    const formattedDate = interviewDate.toLocaleString('en-GH', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
    const message = [
      `Your interview for ${postingTitle || 'the role'} has been scheduled.`,
      `Date and time: ${formattedDate}`,
      interviewer ? `Interviewer: ${interviewer}` : '',
      location ? `Location / meeting link: ${location}` : '',
      notes ? `Additional details: ${notes}` : '',
    ].filter(Boolean).join('\n');
    try {
      await transporter.sendMail({
        from: `"Menos iT Consult" <${getMainFromAddress()}>`,
        to,
        subject: `Interview scheduled: ${postingTitle || 'Career application'}`,
        text: `Hello ${name || 'there'},\n\n${message}\n\nIf you have questions, reply to this email.\n\nMenos iT Consult`,
        html: brandedBroadcastHtml({
          subject: 'Your interview has been scheduled',
          message,
          name,
          portalUrl: `${SITE_URL}/careers`,
        }),
      });
      return { ok: true, error: '' };
    } catch (error) {
      console.error('Applicant interview email error:', error);
      return { ok: false, error: error?.message || String(error) };
    }
}

async function sendApplicantInterviewReminderEmail({
      to,
      name,
      postingTitle,
      scheduledAt,
      interviewer,
      location,
      notes,
      transporter = getTransporter(),
    }) {
      if (!transporter) return { ok: false, error: 'Main-site SMTP is not configured.' };
      const date = new Date(scheduledAt);
      if (Number.isNaN(date.getTime())) return { ok: false, error: 'Invalid interview date.' };
      const formattedDate = date.toLocaleString('en-GH', { dateStyle: 'full', timeStyle: 'short' });
      const message = [
        `Reminder: your interview for ${postingTitle || 'the role'} is coming up.`,
        `Date and time: ${formattedDate}`,
        interviewer ? `Interviewer: ${interviewer}` : '',
        location ? `Location / meeting link: ${location}` : '',
        notes ? `Additional details: ${notes}` : '',
      ].filter(Boolean).join('\n');
      try {
        await transporter.sendMail({
          from: `"Menos iT Consult" <${getMainFromAddress()}>`,
          to,
          subject: `Interview reminder: ${postingTitle || 'Career application'}`,
          text: `Hello ${name || 'there'},\n\n${message}\n\nMenos iT Consult`,
          html: brandedBroadcastHtml({
            subject: 'Interview reminder',
            message,
            name,
            portalUrl: `${SITE_URL}/careers`,
          }),
        });
        return { ok: true, error: '' };
      } catch (error) {
        console.error('Applicant interview reminder email error:', error);
        return { ok: false, error: error?.message || String(error) };
  }
}

async function sendAcademyNotificationEmail({
  to,
  subject,
  message,
  replyTo,
  audienceType = 'students',
  transporter = getAcademyTransporter(),
}) {
  if (!transporter) return { ok: false, error: 'Academy SMTP is not configured.' };
  if (typeof to !== 'string' || !to.trim()) return { ok: false, error: 'A recipient email address is required.' };
  const safeSubject = String(subject || 'MITA Academy notification').replace(/[\r\n]/g, ' ').trim();
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text) return { ok: false, error: 'The Academy email message is empty.' };
  const safeReplyTo = typeof replyTo === 'string' ? replyTo.trim() : '';

  await transporter.sendMail({
    from: `"MITA Academy" <${process.env.ACADEMY_SMTP_FROM || 'academy@menositconsult.com'}>`,
    to: to.trim(),
    ...(safeReplyTo ? { replyTo: safeReplyTo } : {}),
    subject: safeSubject,
    text,
    html: academyNotificationHtml(safeSubject, text, audienceType),
  });
  return { ok: true };
}

module.exports = {
  sendContactEmails,
  sendCareerApplicationConfirmation,
  sendWelcomeEmail,
  resolveContactContext,
  getMainFromAddress,
  getTransporter,
  getAcademyTransporter,
  sendAcademyNotificationEmail,
  sendTipEmails,
  sendInstructorInvitationEmail,
  sendStaffPortalInvitationEmail,
  sendInternPortalInvitationEmail,
  sendStaffTaskAssignmentEmail,
  sendStaffPortalNotificationEmail,
  sendBrandedBroadcastEmail,
  sendRecruiterPortalInvitationEmail,
  sendPortalPasswordResetEmail,
  sendApplicantInterviewScheduledEmail,
  sendApplicantInterviewReminderEmail,
};



