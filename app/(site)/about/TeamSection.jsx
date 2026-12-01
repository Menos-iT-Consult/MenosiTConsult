'use client';

import { useCallback, useEffect, useState } from 'react';
import Reveal from '@/app/components/Reveal';

export default function TeamSection() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const loadMembers = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/content/team', { signal });
      if (!response.ok) throw new Error('Could not load team members.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Team data is unavailable.');
      setMembers(data);
    } catch (loadError) {
      if (loadError.name !== 'AbortError') {
        setError(loadError.message || 'Could not load team members.');
      }
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadMembers(controller.signal);
    return () => controller.abort();
  }, [loadMembers, reloadKey]);

  return (
    <section className="section" style={{ background: '#f8faff' }}>
      <div className="container">
        <Reveal as="div" className="section-label">
          The People
        </Reveal>
        <Reveal as="h2" className="section-title">
          Meet our team
        </Reveal>
        <Reveal as="p" className="section-sub">
          Certified professionals who care about your business as much as you do.
        </Reveal>
        {loading ? (
          <p role="status">Loading team members...</p>
        ) : error ? (
          <p role="alert">
            {error}{' '}
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </p>
        ) : members.length ? (
          <div className="team-grid">
            {members.map((member) => (
              <Reveal as="div" className="team-card" key={member.id}>
                <div className="team-av" style={{ '--h': member.hue }}>
                  {member.image ? (
                    <img src={member.image} alt="" />
                  ) : (
                    member.initials
                  )}
                </div>
                <h3>{member.name}</h3>
                <p className="team-role">{member.role}</p>
                <p className="team-bio">{member.bio}</p>
                {member.tags.length ? (
                  <div className="team-tags">
                    {member.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                ) : null}
              </Reveal>
            ))}
          </div>
        ) : (
          <p>Team profiles will be added soon.</p>
        )}
      </div>
    </section>
  );
}
