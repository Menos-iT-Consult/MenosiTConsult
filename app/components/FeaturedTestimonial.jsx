'use client';

import { useEffect, useState } from 'react';

export default function FeaturedTestimonial() {
  const [testimonial, setTestimonial] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/content/testimonials', { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`Testimonials request failed (${response.status}).`);
        return response.json();
      })
      .then((items) => {
        if (active && Array.isArray(items)) {
          setTestimonial(items.find((item) => item.featured) || items[0] || null);
        }
      })
      .catch((error) => console.error('Failed to load published testimonials:', error));
    return () => {
      active = false;
    };
  }, []);

  if (!testimonial) return null;

  return (
    <section className="home-quote">
      <div className="container">
        <blockquote>
          <svg className="quote-mark" viewBox="0 0 40 28" fill="currentColor" aria-hidden="true">
            <path d="M0 28V17.2C0 9.87 4.6 4.27 13.8 0l2.4 3.6C10.87 5.73 8.13 9 7.6 13.6H14V28H0zm22 0V17.2C22 9.87 26.6 4.27 35.8 0l2.4 3.6C32.87 5.73 30.13 9 29.6 13.6H36V28H22z" />
          </svg>
          <p>&quot;{testimonial.quote}&quot;</p>
          <cite>
            — {[testimonial.name, testimonial.role, testimonial.company].filter(Boolean).join(', ')}
          </cite>
        </blockquote>
        <a href="/testimonials" className="btn btn-ghost">
          Read published testimonials
        </a>
      </div>
    </section>
  );
}
