'use client';

import { useSettings } from '@/lib/use-settings';

/**
 * Trusted-company marquee (homepage). Logos are managed in Admin → Settings →
 * Trusted Companies. Items are rendered twice for the seamless -50% translate
 * loop (replaces the old `track.innerHTML += track.innerHTML` duplication).
 */
export default function TrustedLogos() {
  const settings = useSettings();
  const logos = Array.isArray(settings?.trustedLogos) ? settings.trustedLogos : [];
  if (!logos.length) return null;

  const items = logos.map((l, i) => (
    <div className="marquee-item marquee-logo" key={i}>
      {l?.image ? <img src={l.image} alt={l.name || ''} loading="lazy" /> : l?.name || l}
    </div>
  ));

  return (
    <section className="marquee-section">
      <span className="section-label">Trusted Partners</span>
      <div className="marquee-track" id="marqueeTrack" aria-hidden="true">
        {items}
        {items.map((it, i) => (
          <div className="marquee-item marquee-logo" key={`dup-${i}`} aria-hidden="true">
            {logos[i]?.image ? (
              <img src={logos[i].image} alt={logos[i].name || ''} loading="lazy" />
            ) : (
              logos[i]?.name || logos[i]
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
