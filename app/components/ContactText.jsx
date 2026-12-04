'use client';

import { useSettings } from '@/lib/use-settings';
import Link from 'next/link';
import { buildContactHref } from '@/lib/lead-attribution';

/**
 * Text node driven by Admin → Settings contact info, with a static fallback.
 * kind: 'location' | 'phone' | 'email' | 'whatsapp'
 */
export default function ContactText({ kind, fallback, label, as = 'span', className = '', leadSource = 'site-header' }) {
  const settings = useSettings();
  const contact = settings?.contact || {};
  const configuredValue = typeof contact[kind] === 'string' ? contact[kind].trim() : '';
  const value = configuredValue || fallback;

  if (!configuredValue && (kind === 'phone' || kind === 'whatsapp')) {
    if (kind === 'phone' && as === 'a') {
      return (
        <Link href={buildContactHref(leadSource)} className={className} data-contact={kind}>
          {fallback || 'Contact Us'}
        </Link>
      );
    }
    return null;
  }

  const text = label || value;

  if (as === 'a') {
    const href =
      kind === 'email'
        ? `mailto:${value}`
        : kind === 'whatsapp'
          ? `https://wa.me/${String(value || '').replace(/[^0-9]/g, '')}`
          : kind === 'phone'
            ? `tel:${String(value).replace(/[^\d+]/g, '')}`
            : '#';
    return (
      <a href={href} className={className} data-contact={kind}>
        {text}
      </a>
    );
  }
  return (
    <span className={className} data-contact={kind}>
      {text}
    </span>
  );
}
