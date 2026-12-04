'use client';

import { useEffect, useState } from 'react';

/**
 * Fetches GET /api/content/settings once per page load (shared promise) and
 * returns it. Returns null while loading or when the public settings API fails;
 * callers may use only their explicitly configured safe fallbacks.
 */
let settingsPromise = null;

function fetchSettingsOnce() {
  if (!settingsPromise) {
    settingsPromise = fetch('/api/content/settings', {
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Public settings request failed (${res.status}).`);
        return res.json();
      })
      .catch((error) => {
        console.error('Failed to load public settings:', error);
        return null;
      });
  }
  return settingsPromise;
}

export function useSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    let alive = true;
    fetchSettingsOnce().then((data) => {
      if (alive && data && typeof data === 'object') setSettings(data);
    });
    return () => {
      alive = false;
    };
  }, []);
  return settings;
}
