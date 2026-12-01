'use client';

import { useSettings } from '@/lib/use-settings';

export default function ConfiguredContactItem({ kind, label, children }) {
  const settings = useSettings();
  const rawValue = settings?.contact?.[kind];
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!value) return null;

  const digits = value.replace(/\D/g, '');
  if (!digits) return null;
  const href = kind === 'phone'
    ? `tel:${value.replace(/[^\d+]/g, '')}`
    : kind === 'whatsapp' && digits
      ? `https://wa.me/${digits}`
      : '';
  if (!href) return null;

  return (
    <div className="ci-item">
      {children}
      <div>
        <strong>{label}</strong>
        <p>
          <a
            href={href}
            target={kind === 'whatsapp' ? '_blank' : undefined}
            rel={kind === 'whatsapp' ? 'noopener noreferrer' : undefined}
          >
            {kind === 'whatsapp' ? 'Message us on WhatsApp' : value}
          </a>
        </p>
      </div>
    </div>
  );
}
