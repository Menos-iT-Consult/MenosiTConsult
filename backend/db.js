/**
 * Postgres data-access layer.
 *
 * Exposes small async DAOs that return objects in the SAME camelCase shape the
 * rest of the app already expects (id/title/slug/readTime/...). This lets every
 * route file stay almost identical â€” it just `await`s the DAO instead of
 * reading/writing JSON files â€” and keeps storage in Postgres so writes survive
 * Vercel's read-only filesystem and cross cold start.
 */
// Load `pg` on demand so the app still boots (for static serving / local dev)
  // when pg is not installed or POSTGRES_URL is absent. In production pg is
// always present and pool is created below.
let Pool;
const { getRequiredBootstrapPassword } = require('../lib/admin-bootstrap');
try {
  ({ Pool } = require('pg'));
} catch {
  Pool = null;
}

const pool =
  (process.env.POSTGRES_URL || process.env.DATABASE_URL) && Pool
    ? new Pool({
        connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
        ssl:
          process.env.NODE_ENV === 'production'
            ? { rejectUnauthorized: false }
            : false,
      })
    : null;

function needPool() {
  if (!pool) throw noDbError();
  return lazyPool;
}

function noDbError() {
  const err = new Error(
    'Database not configured. Set POSTGRES_URL (Vercel â†’ Settings â†’ Environment Variables) and redeploy.'
  );
  err.noDb = true;
  return err;
}

// â”€â”€ data dir across deployment layouts (used by first-boot seeding) â”€â”€â”€â”€â”€â”€â”€â”€
// local/PM2: backend/db.js -> ./data;  Vercel: includeFiles copies
// backend/data/** to <lambda>/backend/data, and the bundled handler's
// __dirname is <lambda>/api (same rule server.js uses for public/admin).
const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');
const { newId } = require('../lib/manage-helpers');
const DATA_DIR = (() => {
  const candidates = [
    path.join(__dirname, 'data'),
    path.join(__dirname, '../backend/data'),
    path.join(__dirname, '../data'),
    path.join(process.cwd(), 'backend', 'data'),
  ];
  for (const dir of candidates) {
    try { if (fs.statSync(dir).isDirectory()) return dir; } catch (_) { /* next */ }
  }
  return candidates[0];
})();

function readSeedJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  } catch {
    return fallback;
  }
}

// â”€â”€ one-time bootstrap: create tables + seed on the first query â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Deploying with POSTGRES_URL set is enough â€” no manual `node migrate.js`
// needed. Failures (e.g. transient network) reset the promise so the next
// request retries.
let readyPromise  = null;
let bootstrapping = false;
let lastStaffLoginRateLimitCleanup = 0;

function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      bootstrapping = true;
      try {
        await initDb();
        await seedAll(console.log);
      } finally {
        bootstrapping = false;
      }
    })().catch(err => {
      readyPromise = null; // allow the next request to retry
      // A bootstrap failure means the database is configured but unusable
      // (unreachable, bad credentials, permissions). Tag it so route error
      // handlers answer 503 with the real cause instead of a generic 500.
      if (!err.noDb) err.noDb = true;
      throw err;
    });
  }
  return readyPromise;
}

// Thin pool facade: every DAO call waits for the bootstrap before touching
// SQL. During the bootstrap itself the guard is off, so the seeder's own DAO
// calls (which go through needPool) don't deadlock on their own promise.
const lazyPool = {
  query: async (...args) => {
    if (!bootstrapping) await ensureReady();
    return pool.query(...args);
  },
  connect: (...args) => pool.connect(...args),
  end:     (...args) => pool.end(...args),
};

async function withTransaction(callback) {
  await ensureReady();
  if (!pool) throw noDbError();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function iso(v) {
  if (v == null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string') return v;
  return new Date(v).toISOString();
}

// â”€â”€ row â†’ camelCase mappers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function mapBlog(r) {
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    category: r.category,
    readTime: r.read_time,
    excerpt: r.excerpt,
    content: r.content,
    image: r.image || '',
    featured: !!r.featured,
    status: r.status,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}
function mapMessage(r) {
  return {
    id: r.id,
    createdAt: iso(r.created_at),
    read: !!r.read,
    name: r.name,
    email: r.email,
    phone: r.phone,
    service: r.service,
    source: r.source,
    leadSource: r.lead_source || '',
    message: r.message,
  };
}
function mapSubscriber(r) {
  return {
    email: r.email,
    firstName: r.first_name || '',
    lastName: r.last_name || '',
    subscribedAt: iso(r.subscribed_at),
  };
}
function mapTestimonial(r) {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    company: r.company,
    location: r.location,
    quote: r.quote,
    image: r.image || '',
    rating: r.rating != null ? Number(r.rating) : 5,
    featured: !!r.featured,
    status: r.status,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}
function mapProject(r) {
  let outcomes = [];
  if (r.outcomes != null) {
    if (typeof r.outcomes === 'string') {
      try { outcomes = JSON.parse(r.outcomes); } catch { outcomes = []; }
    } else if (Array.isArray(r.outcomes)) {
      outcomes = r.outcomes;
    }
  }
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    client: r.client,
    location: r.location,
    challenge: r.challenge || '',
    solution: r.solution || '',
    description: r.description,
    image: r.image || '',
    outcomes: Array.isArray(outcomes) ? outcomes : [],
    year: r.year,
    featured: !!r.featured,
    status: r.status,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}
// â”€â”€ settings (key â†’ jsonb value) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function mapTeamMember(r) {
  let tags = r.tags;
  if (typeof tags === 'string') {
    try { tags = JSON.parse(tags); } catch { tags = []; }
  }
  return {
    id: r.id,
    name: r.name,
    role: r.role || '',
    bio: r.bio || '',
    initials: r.initials || '',
    hue: Number.isInteger(Number(r.hue)) ? Number(r.hue) : 210,
    tags: Array.isArray(tags) ? tags : [],
    image: r.image || '',
    sortOrder: Number(r.sort_order) || 0,
    status: r.status || 'draft',
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}
function mapSetting(r) {
  let v = r.value;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* keep raw */ } }
  return { key: r.key, value: v };
}

// â”€â”€ schema â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function initDb() {
  if (!pool) {
    console.warn(
      '[db] POSTGRES_URL not set â€” persistence disabled (static/API serving still works; data-backed API routes return 503 until configured).'
    );
    return;
  }
  const q = (sql) => pool.query(sql);
  await q(`CREATE TABLE IF NOT EXISTS admin (
    username text PRIMARY KEY,
    password_hash text NOT NULL
  );`);
  await q(`CREATE TABLE IF NOT EXISTS blogs (
    id text PRIMARY KEY,
    title text, slug text, category text, read_time text,
    excerpt text, content text, image text NOT NULL DEFAULT '',
    featured boolean DEFAULT false,
    status text DEFAULT 'draft',
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
  );`);
  await q("ALTER TABLE blogs ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT ''");
  await q(`CREATE TABLE IF NOT EXISTS messages (
    id text PRIMARY KEY,
    created_at timestamptz DEFAULT now(),
    read boolean DEFAULT false,
    name text, email text, phone text,
    service text, source text, lead_source text, message text
  );`);
  await q('ALTER TABLE messages ADD COLUMN IF NOT EXISTS lead_source text');
    await q(`CREATE TABLE IF NOT EXISTS subscribers (
    email text PRIMARY KEY,
    first_name text,
    last_name text,
    subscribed_at timestamptz DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS testimonials (
    id text PRIMARY KEY,
    created_at timestamptz DEFAULT now(),
    name text, role text, company text, location text,
    rating int DEFAULT 5, quote text,
    image text,
    featured boolean DEFAULT false, status text DEFAULT 'published'
  );`);
  await q(`CREATE TABLE IF NOT EXISTS projects (
    id text PRIMARY KEY,
    created_at timestamptz DEFAULT now(),
    title text, category text, client text, location text,
    challenge text NOT NULL DEFAULT '',
    solution text NOT NULL DEFAULT '',
    description text, outcomes jsonb DEFAULT '[]'::jsonb,
    year text, featured boolean DEFAULT false, status text DEFAULT 'published'
  );`);
  await q(`CREATE TABLE IF NOT EXISTS career_postings (
    id text PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    title text NOT NULL,
    type text NOT NULL CHECK (type IN ('job', 'internship')),
    department text NOT NULL DEFAULT '',
    location text NOT NULL,
    employment_type text NOT NULL,
    summary text NOT NULL,
    description text NOT NULL,
    requirements text NOT NULL DEFAULT '',
    deadline date,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
    closed_at timestamptz
  );`);
  await q(`CREATE TABLE IF NOT EXISTS career_applications (
    id text PRIMARY KEY,
    posting_id text NOT NULL REFERENCES career_postings(id) ON DELETE CASCADE,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL DEFAULT '',
    cover_letter text NOT NULL DEFAULT '',
    resume_filename text,
    resume_content_type text,
    resume_bytes bytea,
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'shortlisted', 'rejected'))
  );`);
  await q('CREATE INDEX IF NOT EXISTS career_postings_public_idx ON career_postings (status, deadline, created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS career_applications_posting_idx ON career_applications (posting_id, submitted_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS team_members (
    id text PRIMARY KEY,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    name text NOT NULL,
    role text NOT NULL DEFAULT '',
    bio text NOT NULL DEFAULT '',
    initials text NOT NULL DEFAULT '',
    hue int NOT NULL DEFAULT 210,
    tags jsonb NOT NULL DEFAULT '[]'::jsonb,
    image text NOT NULL DEFAULT '',
    sort_order int NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'draft'
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_portal_accounts (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    password_hash text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'disabled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_portal_invitations (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_portal_invitations_staff_idx ON staff_portal_invitations (staff_id, created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_tasks (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE RESTRICT,
    title text NOT NULL,
    description text NOT NULL,
    due_date date,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_tasks_staff_idx ON staff_tasks (staff_id, created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_portal_login_attempts (
    key_hash text PRIMARY KEY,
    attempts int NOT NULL DEFAULT 0,
    window_started_at timestamptz NOT NULL DEFAULT now(),
    blocked_until timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  // image column migration for databases bootstrapped before images existed
  await q('ALTER TABLE testimonials ADD COLUMN IF NOT EXISTS image text');
  await q('ALTER TABLE projects ADD COLUMN IF NOT EXISTS image text');
  await q("ALTER TABLE projects ADD COLUMN IF NOT EXISTS challenge text NOT NULL DEFAULT ''");
  await q("ALTER TABLE projects ADD COLUMN IF NOT EXISTS solution text NOT NULL DEFAULT ''");
  // name columns for newsletter subscribers (bootstrap before these existed)
  await q('ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS first_name text');
  await q('ALTER TABLE subscribers ADD COLUMN IF NOT EXISTS last_name text');
  // uploaded image bytes (served back via GET /api/images/:id) â€” the Vercel
  // filesystem is read-only, so binaries live in Postgres
  await q(`CREATE TABLE IF NOT EXISTS images (
    id text PRIMARY KEY,
    mime text NOT NULL,
    bytes bytea NOT NULL,
    size int NOT NULL,
    created_at timestamptz DEFAULT now()
  );`);
  // R2-backed media: storage='r2' rows keep only metadata (bytes live in R2)
  await q("ALTER TABLE images ADD COLUMN IF NOT EXISTS storage text DEFAULT 'db'");
  await q('ALTER TABLE images ADD COLUMN IF NOT EXISTS r2_key text');
  await q('ALTER TABLE images ALTER COLUMN bytes DROP NOT NULL');
  await q(`CREATE TABLE IF NOT EXISTS settings (
    key text PRIMARY KEY,
    value jsonb
  );`);

  console.log('[db] site tables ensured');
}

// â”€â”€ blogs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getBlogs() {
  const { rows } = await needPool().query('SELECT * FROM blogs ORDER BY created_at DESC');
  return rows.map(mapBlog);
}
async function getPublishedBlogs() {
  const { rows } = await needPool().query(
    `SELECT slug, created_at, updated_at
       FROM blogs
      WHERE status = 'published'
      ORDER BY created_at DESC`
  );
  return rows.map((row) => ({
    slug: row.slug,
    status: 'published',
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }));
}
async function getBlog(id) {
  const { rows } = await needPool().query('SELECT * FROM blogs WHERE id = $1', [id]);
  return rows[0] ? mapBlog(rows[0]) : null;
}
async function getBlogBySlug(slug) {
  const { rows } = await needPool().query(
    'SELECT * FROM blogs WHERE slug = $1 ORDER BY created_at DESC LIMIT 1',
    [slug]
  );
  return rows[0] ? mapBlog(rows[0]) : null;
}
async function createBlog(blog) {
  const now = new Date().toISOString();
  const created = blog.createdAt || now;
  const updated = blog.updatedAt || now;
  const { rows } = await needPool().query(
    `INSERT INTO blogs
      (id, title, slug, category, read_time, excerpt, content, image, featured, status, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [
      blog.id, blog.title, blog.slug, blog.category, blog.readTime,
      blog.excerpt, blog.content, blog.image || '', blog.featured, blog.status, created, updated,
    ]
  );
  return mapBlog(rows[0]);
}
async function updateBlog(id, blog) {
  const now = new Date().toISOString();
  const { rows } = await needPool().query(
    `UPDATE blogs
        SET title=$1, slug=$2, category=$3, read_time=$4, excerpt=$5,
            content=$6, image=$7, featured=$8, updated_at=$9
      WHERE id=$10 RETURNING *`,
    [
      blog.title, blog.slug, blog.category, blog.readTime, blog.excerpt,
      blog.content, blog.image || '', blog.featured, now, id,
    ]
  );
  return rows[0] ? mapBlog(rows[0]) : null;
}
async function deleteBlog(id) {
  await needPool().query('DELETE FROM blogs WHERE id = $1', [id]);
}
async function setBlogStatus(id, status) {
  const { rows } = await needPool().query(
    `UPDATE blogs SET status=$1, updated_at=now() WHERE id=$2 RETURNING *`,
    [status, id]
  );
  return rows[0] ? mapBlog(rows[0]) : null;
}

// â”€â”€ messages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getMessages() {
  const { rows } = await needPool().query('SELECT * FROM messages ORDER BY created_at DESC');
  return rows.map(mapMessage);
}
async function getMessage(id) {
  const { rows } = await needPool().query('SELECT * FROM messages WHERE id = $1', [id]);
  return rows[0] ? mapMessage(rows[0]) : null;
}
async function deleteMessage(id) {
  await needPool().query('DELETE FROM messages WHERE id = $1', [id]);
}
async function markMessageRead(id) {
  const { rows } = await needPool().query(
    'UPDATE messages SET read=true WHERE id=$1 RETURNING *',
    [id]
  );
  return rows[0] ? mapMessage(rows[0]) : null;
}
async function saveMessage(m) {
  const { rows } = await needPool().query(
    `INSERT INTO messages
      (id, created_at, read, name, email, phone, service, source, lead_source, message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [
      m.id, m.createdAt, m.read, m.name, m.email,
      m.phone, m.service, m.source, m.leadSource || '', m.message,
    ]
  );
  return mapMessage(rows[0]);
}

// Flat-file fallback for contact-form enquiries. Used when Postgres is
// unavailable (or the write fails) so an enquiry is never lost. The entries
// are picked up by seedAll() into the `messages` table once Postgres is
// configured (idempotent by id).
async function saveMessageFile(m) {
  const file = path.join(DATA_DIR, 'messages.json');
  let all = readSeedJson('messages.json', []);
  if (!Array.isArray(all)) all = [];
  if (!all.some(x => x.id === m.id)) {
    all.push(m);
    fs.writeFileSync(file, JSON.stringify(all, null, 2), 'utf8');
    all = readSeedJson('messages.json', []);
  }
  return all.find(x => x.id === m.id) || m;
}

// â”€â”€ subscribers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getSubscribers() {
  const { rows } = await needPool().query('SELECT * FROM subscribers ORDER BY subscribed_at DESC');
  return rows.map(mapSubscriber);
}
async function addSubscriber(email, firstName = '', lastName = '') {
  const { rows } = await needPool().query(
    `INSERT INTO subscribers (email, first_name, last_name) VALUES ($1,$2,$3)
     ON CONFLICT (email) DO UPDATE
       SET first_name = COALESCE(NULLIF($2,''), subscribers.first_name),
           last_name  = COALESCE(NULLIF($3,''), subscribers.last_name)
     RETURNING *`,
    [email, firstName, lastName]
  );
  return rows[0] ? mapSubscriber(rows[0]) : null;
}
async function deleteSubscriber(email) {
  await needPool().query('DELETE FROM subscribers WHERE email = $1', [email]);
}

// â”€â”€ testimonials â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getTestimonials() {
  const { rows } = await needPool().query('SELECT * FROM testimonials ORDER BY created_at DESC');
  return rows.map(mapTestimonial);
}
async function getTestimonial(id) {
  const { rows } = await needPool().query('SELECT * FROM testimonials WHERE id = $1', [id]);
  return rows[0] ? mapTestimonial(rows[0]) : null;
}
async function createTestimonial(t) {
  const { rows } = await needPool().query(
    `INSERT INTO testimonials
      (id, created_at, name, role, company, location, rating, quote, image, featured, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      t.id, t.createdAt || new Date().toISOString(), t.name, t.role || '',
      t.company || '', t.location || '', t.rating || 5, t.quote,
      t.image || '', !!t.featured, t.status || 'published',
    ]
  );
  return mapTestimonial(rows[0]);
}
async function updateTestimonial(id, t) {
  const { rows } = await needPool().query(
    `UPDATE testimonials
        SET name=$1, role=$2, company=$3, location=$4, rating=$5,
            quote=$6, image=$7, featured=$8, status=$9
      WHERE id=$10 RETURNING *`,
    [
      t.name, t.role || '', t.company || '', t.location || '',
      t.rating || 5, t.quote, t.image || '', !!t.featured, t.status || 'published', id,
    ]
  );
  return rows[0] ? mapTestimonial(rows[0]) : null;
}
async function deleteTestimonial(id) {
  await needPool().query('DELETE FROM testimonials WHERE id = $1', [id]);
}
async function setTestimonialStatus(id, status) {
  const { rows } = await needPool().query(
    'UPDATE testimonials SET status=$1 WHERE id=$2 RETURNING *',
    [status, id]
  );
  return rows[0] ? mapTestimonial(rows[0]) : null;
}

// â”€â”€ projects â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getProjects() {
  const { rows } = await needPool().query('SELECT * FROM projects ORDER BY created_at DESC');
  return rows.map(mapProject);
}
async function getPublishedProjects() {
  const { rows } = await needPool().query(
    "SELECT * FROM projects WHERE status = 'published' ORDER BY created_at DESC"
  );
  return rows.map(mapProject);
}
async function getProject(id) {
  const { rows } = await needPool().query('SELECT * FROM projects WHERE id = $1', [id]);
  return rows[0] ? mapProject(rows[0]) : null;
}
async function createProject(p) {
  const { rows } = await needPool().query(
    `INSERT INTO projects
      (id, created_at, title, category, client, location, challenge, solution, description, image, outcomes, year, featured, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [
      p.id, p.createdAt || new Date().toISOString(), p.title, p.category || '',
      p.client || '', p.location || '', p.challenge || '', p.solution || '',
      p.description || '',
      p.image || '',
      JSON.stringify(Array.isArray(p.outcomes) ? p.outcomes : []),
      p.year || '', !!p.featured, p.status || 'published',
    ]
  );
  return mapProject(rows[0]);
}
async function updateProject(id, p) {
  const { rows } = await needPool().query(
    `UPDATE projects
        SET title=$1, category=$2, client=$3, location=$4, challenge=$5,
            solution=$6, description=$7, image=$8, outcomes=$9, year=$10,
            featured=$11, status=$12
      WHERE id=$13 RETURNING *`,
    [
      p.title, p.category || '', p.client || '', p.location || '',
      p.challenge || '', p.solution || '', p.description || '',
      p.image || '',
      JSON.stringify(Array.isArray(p.outcomes) ? p.outcomes : []),
      p.year || '', !!p.featured, p.status || 'published', id,
    ]
  );
  return rows[0] ? mapProject(rows[0]) : null;
}
async function deleteProject(id) {
  await needPool().query('DELETE FROM projects WHERE id = $1', [id]);
}
async function setProjectStatus(id, status) {
  const { rows } = await needPool().query(
    'UPDATE projects SET status=$1 WHERE id=$2 RETURNING *',
    [status, id]
  );
  return rows[0] ? mapProject(rows[0]) : null;
}

function mapCareerPosting(row) {
  if (!row) return null;
  return {
    id: row.id,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    title: row.title,
    type: row.type,
    department: row.department || '',
    location: row.location,
    employmentType: row.employment_type,
    summary: row.summary,
    description: row.description,
    requirements: row.requirements || '',
    deadline: row.deadline ? String(row.deadline).slice(0, 10) : '',
    status: row.status,
    closedAt: iso(row.closed_at),
    ...(row.application_count !== undefined
      ? { applicationCount: Number(row.application_count) }
      : {}),
  };
}

function mapCareerApplication(row) {
  return {
    id: row.id,
    postingId: row.posting_id,
    postingTitle: row.posting_title,
    submittedAt: iso(row.submitted_at),
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    coverLetter: row.cover_letter || '',
    resumeFilename: row.resume_filename || '',
    hasResume: row.has_resume === undefined ? !!row.resume_bytes : !!row.has_resume,
    status: row.status,
  };
}

async function listCareerPostings({ publicOnly = false, includeApplicationCounts = false } = {}) {
  const select = includeApplicationCounts
    ? `SELECT posting.*, COALESCE(application_counts.application_count, 0)::int AS application_count
         FROM career_postings posting
         LEFT JOIN (
           SELECT posting_id, COUNT(*)::int AS application_count
             FROM career_applications
            GROUP BY posting_id
         ) application_counts ON application_counts.posting_id = posting.id`
    : 'SELECT * FROM career_postings';
  const where = publicOnly
    ? includeApplicationCounts
      ? 'WHERE posting.status = \'published\' AND (posting.deadline IS NULL OR posting.deadline >= CURRENT_DATE)'
      : "WHERE status = 'published' AND (deadline IS NULL OR deadline >= CURRENT_DATE)"
    : '';
  const sql = `${select} ${where} ORDER BY ${includeApplicationCounts ? 'posting.' : ''}created_at DESC`;
  const { rows } = await needPool().query(sql);
  return rows.map(mapCareerPosting);
}

async function getCareerPosting(id) {
  const { rows } = await needPool().query('SELECT * FROM career_postings WHERE id = $1', [id]);
  return mapCareerPosting(rows[0]);
}

async function createCareerPosting(posting) {
  const { rows } = await needPool().query(
    `INSERT INTO career_postings
      (id, title, type, department, location, employment_type, summary, description, requirements, deadline, status, closed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NULLIF($10,'')::date,$11,
       CASE WHEN $11 = 'closed' THEN now() ELSE NULL END)
     RETURNING *`,
    [
      posting.id, posting.title, posting.type, posting.department, posting.location,
      posting.employmentType, posting.summary, posting.description,
      posting.requirements, posting.deadline, posting.status,
    ]
  );
  return mapCareerPosting(rows[0]);
}

async function updateCareerPosting(id, posting) {
  const { rows } = await needPool().query(
    `UPDATE career_postings
        SET title=$1, type=$2, department=$3, location=$4, employment_type=$5,
            summary=$6, description=$7, requirements=$8, deadline=NULLIF($9,'')::date,
            status=$10, updated_at=now(),
            closed_at=CASE WHEN $10='closed' THEN COALESCE(closed_at,now()) ELSE NULL END
      WHERE id=$11 RETURNING *`,
    [
      posting.title, posting.type, posting.department, posting.location,
      posting.employmentType, posting.summary, posting.description,
      posting.requirements, posting.deadline, posting.status, id,
    ]
  );
  return mapCareerPosting(rows[0]);
}

async function setCareerPostingStatus(id, status) {
  const { rows } = await needPool().query(
    `UPDATE career_postings
        SET status=$1, updated_at=now(),
            closed_at=CASE WHEN $1='closed' THEN COALESCE(closed_at,now()) ELSE NULL END
      WHERE id=$2 RETURNING *`,
    [status, id]
  );
  return mapCareerPosting(rows[0]);
}

async function deleteCareerPosting(id) {
  await needPool().query('DELETE FROM career_postings WHERE id=$1', [id]);
}

async function purgeExpiredCareerApplications() {
  const { rowCount } = await needPool().query(
    `DELETE FROM career_applications AS application
       USING career_postings AS posting
      WHERE application.posting_id=posting.id
        AND (
          (posting.status='closed' AND COALESCE(posting.closed_at, posting.deadline::timestamptz) < now() - interval '12 months')
          OR (posting.status='published' AND posting.deadline < CURRENT_DATE - interval '12 months')
        )`
  );
  return rowCount;
}

function mapStaffPortalAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    status: row.status,
    createdAt: iso(row.created_at),
    taskCount: Number(row.task_count || 0),
  };
}

function mapStaffTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name || '',
    staffEmail: row.staff_email || '',
    title: row.title,
    description: row.description,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    status: row.status,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    completedAt: iso(row.completed_at),
  };
}

async function listStaffPortalAccounts() {
  const { rows } = await needPool().query(
    `SELECT account.*, COUNT(task.id)::int AS task_count
       FROM staff_portal_accounts account
       LEFT JOIN staff_tasks task ON task.staff_id = account.id
      GROUP BY account.id
      ORDER BY account.created_at DESC`
  );
  return rows.map(mapStaffPortalAccount);
}

async function getStaffPortalAccount(id) {
  const { rows } = await needPool().query(
    'SELECT * FROM staff_portal_accounts WHERE id = $1',
    [id]
  );
  return mapStaffPortalAccount(rows[0]);
}

async function getStaffPortalAuthByEmail(email) {
  const { rows } = await needPool().query(
    `SELECT id, name, email, password_hash, status
       FROM staff_portal_accounts WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email]
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    name: rows[0].name,
    email: rows[0].email,
    passwordHash: rows[0].password_hash || '',
    status: rows[0].status,
  };
}

async function createStaffPortalInvitation({ id, name, email, tokenHash, expiresAt }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO staff_portal_accounts (id, name, email, status)
       VALUES ($1, $2, $3, 'pending')
       RETURNING *`,
      [id, name, email]
    );
    await client.query(
      `INSERT INTO staff_portal_invitations (id, staff_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [newId('staff-invite'), id, tokenHash, expiresAt]
    );
    return mapStaffPortalAccount(rows[0]);
  });
}

async function rotateStaffPortalInvitation(staffId, tokenHash, expiresAt) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM staff_portal_accounts
        WHERE id = $1 AND status = 'pending'
        FOR UPDATE`,
      [staffId]
    );
    if (!rows[0]) return null;
    await client.query(
      `UPDATE staff_portal_invitations
          SET consumed_at = COALESCE(consumed_at, now())
        WHERE staff_id = $1 AND consumed_at IS NULL`,
      [staffId]
    );
    await client.query(
      `INSERT INTO staff_portal_invitations (id, staff_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [newId('staff-invite'), staffId, tokenHash, expiresAt]
    );
    return mapStaffPortalAccount(rows[0]);
  });
}

async function acceptStaffPortalInvitation(tokenHash, passwordHash) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT invitation.id AS invitation_id, invitation.expires_at, invitation.consumed_at,
              account.*, now() AS database_now
         FROM staff_portal_invitations invitation
         JOIN staff_portal_accounts account ON account.id = invitation.staff_id
        WHERE invitation.token_hash = $1
        FOR UPDATE OF invitation, account`,
      [tokenHash]
    );
    const account = rows[0];
    if (
      !account ||
      account.status !== 'pending' ||
      account.consumed_at ||
      new Date(account.expires_at).getTime() <= new Date(account.database_now).getTime()
    ) return null;

    await client.query(
      'UPDATE staff_portal_invitations SET consumed_at = now() WHERE id = $1',
      [account.invitation_id]
    );
    const { rows: updated } = await client.query(
      `UPDATE staff_portal_accounts
          SET password_hash = $2, status = 'active', updated_at = now()
        WHERE id = $1 AND status = 'pending'
        RETURNING *`,
      [account.id, passwordHash]
    );
    return mapStaffPortalAccount(updated[0]);
  });
}

async function setStaffPortalAccountStatus(id, status) {
  const { rows } = await needPool().query(
    `UPDATE staff_portal_accounts
        SET status = $2, updated_at = now()
      WHERE id = $1 AND status IN ('active', 'disabled')
        AND ($2 <> 'active' OR password_hash IS NOT NULL)
      RETURNING *`,
    [id, status]
  );
  return mapStaffPortalAccount(rows[0]);
}

async function listStaffTasks() {
  const { rows } = await needPool().query(
    `SELECT task.*, account.name AS staff_name, account.email AS staff_email
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.id = task.staff_id
      ORDER BY task.created_at DESC`
  );
  return rows.map(mapStaffTask);
}

async function createStaffTask({ id, staffId, title, description, dueDate }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_tasks (id, staff_id, title, description, due_date)
     SELECT $1, account.id, $3, $4, NULLIF($5, '')::date
       FROM staff_portal_accounts account
      WHERE account.id = $2 AND account.status = 'active'
     RETURNING *`,
    [id, staffId, title, description, dueDate || '']
  );
  if (!rows[0]) return null;
  const { rows: staffRows } = await needPool().query(
    `SELECT name AS staff_name, email AS staff_email
       FROM staff_portal_accounts WHERE id = $1`,
    [staffId]
  );
  return mapStaffTask({ ...rows[0], ...staffRows[0] });
}

async function listAssignedStaffTasks(staffId) {
  const { rows } = await needPool().query(
    `SELECT task.*, account.name AS staff_name, account.email AS staff_email
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.id = task.staff_id
      WHERE task.staff_id = $1
      ORDER BY CASE task.status
        WHEN 'pending' THEN 0
        WHEN 'in_progress' THEN 1
        ELSE 2
      END, task.due_date ASC NULLS LAST, task.created_at DESC`,
    [staffId]
  );
  return rows.map(mapStaffTask);
}

async function updateAssignedStaffTaskStatus(staffId, taskId, status) {
  const { rows } = await needPool().query(
    `UPDATE staff_tasks
        SET status = $3, updated_at = now(),
            completed_at = CASE WHEN $3 = 'completed' THEN COALESCE(completed_at, now()) ELSE NULL END
      WHERE id = $1 AND staff_id = $2
      RETURNING *`,
    [taskId, staffId, status]
  );
  return rows[0] ? mapStaffTask(rows[0]) : null;
}

async function reserveStaffPortalLoginAttempts(keys) {
  if (Date.now() - lastStaffLoginRateLimitCleanup > 60 * 60 * 1000) {
    await needPool().query(
      `DELETE FROM staff_portal_login_attempts
        WHERE updated_at < now() - interval '24 hours'`
    );
    lastStaffLoginRateLimitCleanup = Date.now();
  }

  let retryAfterSeconds = 0;
  for (const { keyHash, limit, windowSeconds } of keys) {
    const { rows } = await needPool().query(
      `INSERT INTO staff_portal_login_attempts
        (key_hash, attempts, window_started_at, updated_at)
       VALUES ($1, 1, now(), now())
       ON CONFLICT (key_hash) DO UPDATE SET
         attempts = CASE
           WHEN staff_portal_login_attempts.blocked_until > now()
             THEN staff_portal_login_attempts.attempts
           WHEN staff_portal_login_attempts.window_started_at <= now() - ($3 * interval '1 second')
             THEN 1
           ELSE staff_portal_login_attempts.attempts + 1
         END,
         window_started_at = CASE
           WHEN staff_portal_login_attempts.blocked_until > now()
             THEN staff_portal_login_attempts.window_started_at
           WHEN staff_portal_login_attempts.window_started_at <= now() - ($3 * interval '1 second')
             THEN now()
           ELSE staff_portal_login_attempts.window_started_at
         END,
         blocked_until = CASE
           WHEN staff_portal_login_attempts.blocked_until > now()
             THEN staff_portal_login_attempts.blocked_until
           WHEN staff_portal_login_attempts.window_started_at <= now() - ($3 * interval '1 second')
             THEN NULL
           WHEN staff_portal_login_attempts.attempts + 1 > $2
             THEN now() + ($3 * interval '1 second')
           ELSE NULL
         END,
         updated_at = now()
       RETURNING GREATEST(CEIL(EXTRACT(EPOCH FROM (blocked_until - now()))), 0)::int AS retry_after_seconds`,
      [keyHash, limit, windowSeconds]
    );
    retryAfterSeconds = Math.max(retryAfterSeconds, Number(rows[0]?.retry_after_seconds) || 0);
  }
  return { allowed: retryAfterSeconds === 0, retryAfterSeconds };
}

async function clearStaffPortalLoginAttempts(keys) {
  await needPool().query(
    'DELETE FROM staff_portal_login_attempts WHERE key_hash = ANY($1::text[])',
    [keys.map(({ keyHash }) => keyHash)]
  );
}

async function createCareerApplication(application) {
  const { rows } = await needPool().query(
    `WITH eligible_posting AS (
       SELECT id, title FROM career_postings
        WHERE id=$2 AND status='published'
          AND (deadline IS NULL OR deadline >= CURRENT_DATE)
     ),
     inserted_application AS (
       INSERT INTO career_applications
         (id, posting_id, name, email, phone, cover_letter, resume_filename, resume_content_type, resume_bytes)
       SELECT $1, posting.id, $3,$4,$5,$6,$7,$8,$9
         FROM eligible_posting posting
       RETURNING id, posting_id
     )
     SELECT inserted_application.id, eligible_posting.title AS posting_title
       FROM inserted_application
       JOIN eligible_posting ON eligible_posting.id = inserted_application.posting_id`,
    [
      application.id, application.postingId, application.name, application.email,
      application.phone, application.coverLetter, application.resumeFilename || null,
      application.resumeContentType || null, application.resumeBytes || null,
    ]
  );
  if (!rows.length) return null;
  return { id: rows[0].id, postingTitle: rows[0].posting_title };
}

async function listCareerApplications() {
  await purgeExpiredCareerApplications();
  const { rows } = await needPool().query(
    `SELECT application.id, application.posting_id, posting.title AS posting_title,
            application.submitted_at, application.name, application.email, application.phone,
            application.cover_letter, application.resume_filename,
            application.resume_bytes IS NOT NULL AS has_resume, application.status
       FROM career_applications application
       JOIN career_postings posting ON posting.id=application.posting_id
      ORDER BY application.submitted_at DESC`
  );
  return rows.map(mapCareerApplication);
}

async function getCareerApplicationResume(id) {
  const { rows } = await needPool().query(
    `SELECT resume_filename, resume_content_type, resume_bytes
       FROM career_applications WHERE id=$1 AND resume_bytes IS NOT NULL`,
    [id]
  );
  return rows[0] ? {
    filename: rows[0].resume_filename,
    contentType: rows[0].resume_content_type,
    bytes: rows[0].resume_bytes,
  } : null;
}

async function setCareerApplicationStatus(id, status) {
  const { rows } = await needPool().query(
    'UPDATE career_applications SET status=$1 WHERE id=$2 RETURNING id',
    [status, id]
  );
  return rows.length > 0;
}

async function deleteCareerApplication(id) {
  const { rows } = await needPool().query(
    'DELETE FROM career_applications WHERE id=$1 RETURNING id',
    [id]
  );
  return rows.length > 0;
}

async function getTeamMembers() {
  const { rows } = await needPool().query(
    'SELECT * FROM team_members ORDER BY sort_order ASC, created_at ASC'
  );
  return rows.map(mapTeamMember);
}
async function getTeamMember(id) {
  const { rows } = await needPool().query('SELECT * FROM team_members WHERE id = $1', [id]);
  return rows[0] ? mapTeamMember(rows[0]) : null;
}
async function createTeamMember(member) {
  const { rows } = await needPool().query(
    `INSERT INTO team_members
      (id, created_at, updated_at, name, role, bio, initials, hue, tags, image, sort_order, status)
     VALUES ($1,$2,now(),$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      member.id, member.createdAt || new Date().toISOString(), member.name,
      member.role || '', member.bio || '', member.initials || '', member.hue,
      JSON.stringify(member.tags || []), member.image || '', member.sortOrder || 0,
      member.status || 'published',
    ]
  );
  return mapTeamMember(rows[0]);
}
async function updateTeamMember(id, member) {
  const { rows } = await needPool().query(
    `UPDATE team_members
        SET updated_at=now(), name=$1, role=$2, bio=$3, initials=$4,
            hue=$5, tags=$6, image=$7, sort_order=$8, status=$9
      WHERE id=$10 RETURNING *`,
    [
      member.name, member.role || '', member.bio || '', member.initials || '',
      member.hue, JSON.stringify(member.tags || []), member.image || '',
      member.sortOrder || 0, member.status || 'draft', id,
    ]
  );
  return rows[0] ? mapTeamMember(rows[0]) : null;
}
async function deleteTeamMember(id) {
  await needPool().query('DELETE FROM team_members WHERE id = $1', [id]);
}
async function setTeamMemberStatus(id, status) {
  const { rows } = await needPool().query(
    'UPDATE team_members SET status=$1, updated_at=now() WHERE id=$2 RETURNING *',
    [status, id]
  );
  return rows[0] ? mapTeamMember(rows[0]) : null;
}

// â”€â”€ settings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// â”€â”€ uploaded images (bytes in Postgres; served via GET /api/images/:id) â”€â”€â”€â”€â”€â”€
const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const IMAGE_MAX_BYTES = 16 * 1024 * 1024; // inline upload cap; presigned R2 path allows up to 100 MB

async function saveImage(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const e = new Error('Empty upload.'); e.badRequest = true; throw e;
  }
  if (!IMAGE_MIMES.includes(mime)) {
    const e = new Error('Unsupported image type. Use JPEG, PNG, WebP, GIF or AVIF.'); e.badRequest = true; throw e;
  }
  if (buffer.length > IMAGE_MAX_BYTES) {
    const e = new Error('Image too large (max 16 MB).'); e.badRequest = true; throw e;
  }
  const id = 'img-' + Date.now().toString(36) + crypto.randomBytes(6).toString('hex');
  await needPool().query(
    'INSERT INTO images (id, mime, bytes, size) VALUES ($1,$2,$3,$4)',
    [id, mime, buffer, buffer.length]
  );
  return { id, url: `/api/images/${id}`, mime, size: buffer.length };
}

/**
 * R2-backed upload: record metadata only (bytes live in Cloudflare R2).
 * Returns { id, url, mime, size } — url is the public R2 URL when
 * R2_PUBLIC_BASE is set, otherwise /api/images/:id (proxied from R2).
 */
async function saveImageRef(id, mime, size, r2Key, publicUrl) {
  await needPool().query(
    `INSERT INTO images (id, mime, bytes, size, storage, r2_key)
     VALUES ($1,$2,NULL,$3,'r2',$4)`,
    [id, mime, size, r2Key]
  );
  return { id, url: publicUrl || `/api/images/${id}`, mime, size };
}

async function getImage(id) {
  const { rows } = await needPool().query('SELECT * FROM images WHERE id = $1', [id]);
  if (!rows[0]) return null;
  const r = rows[0];
  if (r.storage === 'r2') {
    return { id: r.id, mime: r.mime, size: Number(r.size), storage: 'r2', r2Key: r.r2_key, bytes: null };
  }
  return {
    id: r.id,
    mime: r.mime,
    size: Number(r.size),
    storage: 'db',
    bytes: Buffer.isBuffer(r.bytes) ? r.bytes : Buffer.from(r.bytes),
  };
}

async function getSettings() {
  const { rows } = await needPool().query('SELECT * FROM settings');
  return rows.map(mapSetting);
}
async function upsertSettings(entries) {
  const values = [];
  const tuples = entries.map(([key, value], i) => {
    values.push(key, JSON.stringify(value));
    return `($${i * 2 + 1}::text, $${i * 2 + 2}::jsonb)`;
  });
  if (tuples.length === 0) return;
  await needPool().query(
    `INSERT INTO settings (key, value) VALUES ${tuples.join(', ')}
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    values
  );
}
async function getSetting(key) {
  const { rows } = await needPool().query('SELECT * FROM settings WHERE key = $1', [key]);
  return rows[0] ? mapSetting(rows[0]) : null;
}
async function setSetting(key, value) {
  const { rows } = await needPool().query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
     RETURNING *`,
    [key, JSON.stringify(value)]
  );
  return mapSetting(rows[0]);
}

// â”€â”€ admin â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function getAdmin() {
  const { rows } = await needPool().query('SELECT * FROM admin WHERE username = $1', ['admin']);
  if (!rows[0]) return { username: 'admin', passwordHash: '' };
  return { username: rows[0].username, passwordHash: rows[0].password_hash };
}
async function updateAdminPassword(hash) {
  await needPool().query(
    `INSERT INTO admin (username, password_hash) VALUES ('admin', $1)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [hash]
  );
}

// â”€â”€ first-boot seeding (idempotent) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Seeds from backend/data/*.json only where rows are missing. Runs
// automatically on the first query after a cold start (see ensureReady) and
// from `node migrate.js`. Existing rows/settings are always kept.
async function seedAll(log = () => {}) {
  const bcrypt = require('bcryptjs');

  // Seed the initial admin only when an explicit, strong password is configured.
  const admin = await getAdmin();
  if (!admin.passwordHash) {
    const pw = getRequiredBootstrapPassword('ADMIN_PASSWORD');
    await updateAdminPassword(bcrypt.hashSync(pw, 12));
    log('[seed] admin password set from ADMIN_PASSWORD (username: admin)');
  }

  // blogs
  const blogs = readSeedJson('blogs.json', []);
  let n = 0;
  for (const b of blogs) {
    if (!b.id || (await getBlog(b.id))) continue;
    await createBlog(b); n++;
  }
  if (n) log(`[seed] blogs: ${n}/${blogs.length} added`);

  // messages
  const messages = readSeedJson('messages.json', []);
  n = 0;
  for (const m of messages) {
    if (!m.id || (await getMessage(m.id))) continue;
    await saveMessage(m); n++;
  }
  if (n) log(`[seed] messages: ${n}/${messages.length} added`);

  // subscribers
  const subs = readSeedJson('subscribers.json', []);
  n = 0;
  for (const s of subs) {
    if (!s.email) continue;
    const existing = await getSubscribers();
    if (existing.find(x => x.email.toLowerCase() === s.email.toLowerCase())) continue;
    await addSubscriber(s.email); n++;
  }
  if (n) log(`[seed] subscribers: ${n}/${subs.length} added`);

  // testimonials
  const testimonials = readSeedJson('testimonials.json', []);
  n = 0;
  for (const t of testimonials) {
    if (!t.id || !t.quote || (await getTestimonial(t.id))) continue;
    await createTestimonial({
      id: t.id,
      name: t.name || '',
      role: t.role || '',
      company: t.company || '',
      location: t.location || '',
      rating: t.rating || 5,
      quote: t.quote,
      featured: !!t.featured,
      status: t.status || 'published',
      createdAt: t.createdAt,
    });
    n++;
  }
  if (n) log(`[seed] testimonials: ${n}/${testimonials.length} added`);

  // projects
  const projects = readSeedJson('projects.json', []);
  n = 0;
  for (const p of projects) {
    if (!p.id || !p.title || (await getProject(p.id))) continue;
    await createProject({
      id: p.id,
      title: p.title,
      category: p.category || '',
      client: p.client || '',
      location: p.location || '',
      description: p.description || '',
      outcomes: Array.isArray(p.outcomes) ? p.outcomes : [],
      year: p.year || '',
      featured: !!p.featured,
      status: p.status || 'published',
      createdAt: p.createdAt,
    });
    n++;
  }
  if (n) log(`[seed] projects: ${n}/${projects.length} added`);

  const team = readSeedJson('team.json', []);
  n = 0;
  for (const member of team) {
    if (!member.id || !member.name || (await getTeamMember(member.id))) continue;
    await createTeamMember({
      id: member.id,
      name: member.name,
      role: member.role || '',
      bio: member.bio || '',
      initials: member.initials || '',
      hue: Number.isInteger(member.hue) ? member.hue : 210,
      tags: Array.isArray(member.tags) ? member.tags : [],
      image: member.image || '',
      sortOrder: Number.isInteger(member.sortOrder) ? member.sortOrder : n,
      status: member.status || 'published',
      createdAt: member.createdAt,
    });
    n++;
  }
  if (n) log(`[seed] team members: ${n}/${team.length} added`);

  // settings defaults (only if not already set)
  if (!(await getSetting('contact'))) {
    await setSetting('contact', {
      email: 'minnahmat50@gmail.com',
      phone: '',
      whatsapp: '',
      location: 'Accra, Greater Accra Region, Ghana',
    });
    log('[seed] default contact info seeded');
  }
}

module.exports = {
  pool,
  needPool,
  initDb,
  seedAll,
  ensureReady,
  getBlogs, getPublishedBlogs, getBlog, getBlogBySlug, createBlog, updateBlog, deleteBlog, setBlogStatus,
  getMessages, getMessage, deleteMessage, markMessageRead, saveMessage, saveMessageFile,
  getSubscribers, addSubscriber, deleteSubscriber,
  getTestimonials, getTestimonial, createTestimonial, updateTestimonial, deleteTestimonial, setTestimonialStatus,
  getProjects, getPublishedProjects, getProject, createProject, updateProject, deleteProject, setProjectStatus,
  listCareerPostings, getCareerPosting, createCareerPosting, updateCareerPosting,
  setCareerPostingStatus, deleteCareerPosting, createCareerApplication,
  listCareerApplications, getCareerApplicationResume, setCareerApplicationStatus,
  deleteCareerApplication, purgeExpiredCareerApplications,
  getTeamMembers, getTeamMember, createTeamMember, updateTeamMember, deleteTeamMember, setTeamMemberStatus,
  saveImage, saveImageRef, getImage,
  getSettings, getSetting, setSetting, upsertSettings,
  listStaffPortalAccounts, getStaffPortalAccount, getStaffPortalAuthByEmail,
  createStaffPortalInvitation, rotateStaffPortalInvitation, acceptStaffPortalInvitation,
  setStaffPortalAccountStatus, listStaffTasks, createStaffTask, listAssignedStaffTasks,
  updateAssignedStaffTaskStatus, reserveStaffPortalLoginAttempts, clearStaffPortalLoginAttempts,
  getAdmin, updateAdminPassword,
};
