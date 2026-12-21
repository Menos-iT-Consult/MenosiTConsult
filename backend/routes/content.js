/**
 * Content routes — public (read-only), consumed by the website pages.
 *   GET /api/content/testimonials  -> published testimonials (featured first, then newest)
 *   GET /api/content/projects      -> published projects     (featured first, then newest)
 *   GET /api/content/settings      -> public contact info and reviewed company names
 */
const express = require('express');
const router = express.Router();
const db = require('../db');

const DEFAULT_SETTINGS = {
  contact: {
    email: 'minnahmat50@gmail.com',
    phone: '',
    whatsapp: '',
    location: 'Accra, Greater Accra Region, Ghana',
  },
};

router.get('/testimonials', async (req, res) => {
  try {
    const all = await db.getTestimonials();
    const published = all.filter(t => t.status === 'published');
    published.sort((a, b) => (b.featured - a.featured) ||
      (new Date(b.createdAt) - new Date(a.createdAt)));
    res.json(published);
  } catch (err) {
    console.error('[content] testimonials error:', err.message);
    if (err.noDb) return res.status(503).json({ error: err.message });
    res.status(500).json({ error: 'Failed to load testimonials.' });
  }
});

router.get('/projects', async (req, res) => {
  try {
    const all = await db.getProjects();
    const published = all.filter(p => p.status === 'published');
    published.sort((a, b) => (b.featured - a.featured) ||
      (new Date(b.createdAt) - new Date(a.createdAt)));
    res.json(published);
  } catch (err) {
    console.error('[content] projects error:', err.message);
    if (err.noDb) return res.status(503).json({ error: err.message });
    res.status(500).json({ error: 'Failed to load projects.' });
  }
});

router.get('/settings', async (req, res) => {
  try {
    const rows = await db.getSettings();
    const stored = {};
    for (const r of rows) stored[r.key] = r.value;
    res.json({
      contact: stored.contact || DEFAULT_SETTINGS.contact,
      trustedLogos:
        stored.trustedLogosReviewed === true && Array.isArray(stored.trustedLogos)
          ? stored.trustedLogos
          : [],
    });
  } catch (err) {
    console.error('[content] settings error:', err.message);
    if (err.noDb) return res.status(503).json({ error: err.message });
    res.status(500).json({ error: 'Failed to load settings.' });
  }
});

module.exports = router;
