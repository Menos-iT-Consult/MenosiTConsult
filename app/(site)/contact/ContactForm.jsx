'use client';

import { useEffect, useState } from 'react';
import Reveal from '@/app/components/Reveal';
import { normalizeLeadSource, normalizeService } from '@/lib/lead-attribution';

export default function ContactForm() {
  const [sending, setSending] = useState(false);
  const [service, setService] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [feedback, setFeedback] = useState(null);

  const today = new Date();
  const minimumAssessmentDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setService(normalizeService(params.get('service')));
    setLeadSource(normalizeLeadSource(params.get('leadSource')));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;

    const fd = new FormData(form);
    const payload = Object.fromEntries(
      [...fd.entries()].map(([k, v]) => [k, String(v).trim()])
    );
    const assessmentDate = payload.assessmentDate || '';
    const assessmentTime = payload.assessmentTime || '';
    const newsletterOptIn = payload.newsletterOptIn === 'true';
    delete payload.assessmentDate;
    delete payload.assessmentTime;
    delete payload.newsletterOptIn;

    if (assessmentTime && !assessmentDate) {
      setFeedback({ type: 'error', message: 'Choose a preferred assessment date for that time window.' });
      return;
    }
    if (assessmentDate && !assessmentTime) {
      setFeedback({ type: 'error', message: 'Choose a preferred assessment time window.' });
      return;
    }
    if (assessmentDate) {
      const weekday = new Date(`${assessmentDate}T12:00:00`).getDay();
      if (assessmentDate < minimumAssessmentDate) {
        setFeedback({ type: 'error', message: 'Choose today or a future date for your assessment request.' });
        return;
      }
      if (weekday === 0 || weekday === 6) {
        setFeedback({ type: 'error', message: 'Choose a weekday for your assessment request.' });
        return;
      }
    }

    if (assessmentDate && assessmentTime) {
      payload.message = `${payload.message}\n\nPreferred IT assessment: ${assessmentDate}, ${assessmentTime} Accra time (GMT). This is a request, not a confirmed appointment.`;
    }
    payload.newsletterOptIn = newsletterOptIn;

    setSending(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({ type: 'success', message: data.message || 'Your enquiry has been received.' });
        form.reset();
        setService('');
        setLeadSource('');
      } else {
        setFeedback({ type: 'error', message: data.error || 'Something went wrong. Please try again.' });
      }
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Could not reach the server. Please try again or email us at minnahmat50@gmail.com.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Reveal as="form" className="contact-form" id="contactForm" onSubmit={submit}>
      <h3>Send us a message</h3>
      <input type="hidden" name="leadSource" value={leadSource} />
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="cf-first">First Name</label>
          <input id="cf-first" name="firstName" type="text" placeholder="John" required disabled={sending} />
        </div>
        <div className="form-group">
          <label htmlFor="cf-last">Last Name</label>
          <input id="cf-last" name="lastName" type="text" placeholder="Doe" required disabled={sending} />
        </div>
      </div>
      <div className="form-group">
        <label htmlFor="cf-email">Email Address</label>
        <input id="cf-email" name="email" type="email" placeholder="john@company.com" required disabled={sending} />
      </div>
      <div className="form-group">
        <label htmlFor="cf-phone">Phone Number</label>
        <input id="cf-phone" name="phone" type="tel" placeholder="Your phone number (optional)" disabled={sending} />
      </div>
      <div className="form-group">
        <label htmlFor="cf-service">Service Interested In</label>
        <select id="cf-service" name="service" value={service} onChange={(event) => setService(event.target.value)} disabled={sending}>
          <option value="">Select a service</option>
          <option>Network Design &amp; Implementation</option>
          <option>Cybersecurity</option>
          <option>Cloud Solutions</option>
          <option>Web Development</option>
          <option>Software Development</option>
          <option>IT Consulting</option>
          <option>IT Support</option>
          <option>Data Management</option>
          <option>Not sure yet</option>
        </select>
      </div>
      <div className="form-group">
        <label htmlFor="cf-assessment-date">Preferred assessment date (optional)</label>
        <input id="cf-assessment-date" name="assessmentDate" type="date" min={minimumAssessmentDate} disabled={sending} />
      </div>
      <div className="form-group">
        <label htmlFor="cf-assessment-time">Preferred time window (Accra time, GMT)</label>
        <select id="cf-assessment-time" name="assessmentTime" defaultValue="" disabled={sending}>
          <option value="">Select a weekday time window</option>
          <option value="09:00-11:00">9:00am–11:00am</option>
          <option value="11:00-13:00">11:00am–1:00pm</option>
          <option value="13:00-15:00">1:00pm–3:00pm</option>
          <option value="15:00-17:00">3:00pm–5:00pm</option>
        </select>
        <small>We’ll contact you to confirm availability; this is a request, not a confirmed booking.</small>
      </div>
      <div className="form-group">
        <label htmlFor="cf-source">How did you hear about us?</label>
        <select id="cf-source" name="source" disabled={sending}>
          <option value="">Select an option</option>
          <option>Google Search</option>
          <option>Word of mouth / referral</option>
          <option>Social media</option>
          <option>Our website</option>
          <option>Other</option>
        </select>
      </div>
      <div className="form-group checkbox-group">
        <label className="checkbox-label" htmlFor="cf-newsletter">
          <input id="cf-newsletter" type="checkbox" name="newsletterOptIn" value="true" disabled={sending} />
          <span>Send me the Menos iT Consult newsletter and practical IT tips by email.</span>
        </label>
      </div>
      <div className="form-group">
        <label htmlFor="cf-message">Message</label>
        <textarea
          id="cf-message"
          name="message"
          rows="5"
          placeholder="Tell us about your business and what you&apos;re looking for..."
          required
          disabled={sending}
        />
      </div>
      {feedback && (
        <div
          className={`contact-form-feedback contact-form-feedback--${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {feedback.message}
        </div>
      )}
      <button type="submit" className="btn btn-primary btn-full" disabled={sending}>
        {sending ? 'Sending…' : 'Send Message'}
      </button>
    </Reveal>
  );
}
