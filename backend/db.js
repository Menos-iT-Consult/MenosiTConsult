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
  await q(`DO $$ BEGIN
    IF EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = 'career_applications_status_check'
         AND conrelid = 'career_applications'::regclass
    ) THEN
      ALTER TABLE career_applications DROP CONSTRAINT career_applications_status_check;
    END IF;
    ALTER TABLE career_applications ADD CONSTRAINT career_applications_status_check
      CHECK (status IN ('new','reviewing','shortlisted','rejected','passed','failed'));
  END $$;`);
  await q(`CREATE TABLE IF NOT EXISTS applicant_portal_accounts (
    id text PRIMARY KEY,
    application_id text UNIQUE REFERENCES career_applications(id) ON DELETE CASCADE,
    email text NOT NULL UNIQUE,
    password_hash text,
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS applicant_interviews (
    id text PRIMARY KEY,
    application_id text NOT NULL REFERENCES career_applications(id) ON DELETE CASCADE,
    scheduled_at timestamptz NOT NULL,
    interviewer text NOT NULL DEFAULT '',
    location text NOT NULL DEFAULT '',
    notes text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled')),
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('ALTER TABLE applicant_interviews ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz');
  await q(`CREATE TABLE IF NOT EXISTS applicant_scorecards (
    id text PRIMARY KEY,
    application_id text NOT NULL REFERENCES career_applications(id) ON DELETE CASCADE,
    recruiter_id text NOT NULL REFERENCES recruiter_portal_accounts(id) ON DELETE CASCADE,
    overall_score int NOT NULL CHECK (overall_score BETWEEN 1 AND 5),
    communication_score int NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
    technical_score int NOT NULL CHECK (technical_score BETWEEN 1 AND 5),
    culture_score int NOT NULL CHECK (culture_score BETWEEN 1 AND 5),
    recommendation text NOT NULL CHECK (recommendation IN ('strong_hire','hire','hold','no_hire')),
    feedback text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(application_id,recruiter_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS recruiter_tasks (
    id text PRIMARY KEY,
    recruiter_id text NOT NULL REFERENCES recruiter_portal_accounts(id) ON DELETE CASCADE,
    application_id text REFERENCES career_applications(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    due_at timestamptz,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS applicant_notes (
    id text PRIMARY KEY,
    application_id text NOT NULL REFERENCES career_applications(id) ON DELETE CASCADE,
    author text NOT NULL,
    note text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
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
    phone text NOT NULL DEFAULT '',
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
  await q(`CREATE TABLE IF NOT EXISTS intern_portal_accounts (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    phone text NOT NULL DEFAULT '',
    department text NOT NULL DEFAULT '',
    password_hash text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'disabled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_portal_invitations (
    id text PRIMARY KEY,
    intern_id text NOT NULL REFERENCES intern_portal_accounts(id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_tasks (
    id text PRIMARY KEY,
    intern_id text NOT NULL REFERENCES intern_portal_accounts(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL,
    due_date date,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_announcements (
    id text PRIMARY KEY,
    title text NOT NULL,
    body text NOT NULL,
    published boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_learning_plans (
    id text PRIMARY KEY,
    intern_id text NOT NULL REFERENCES intern_portal_accounts(id) ON DELETE CASCADE,
    supervisor_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    title text NOT NULL,
    objectives text NOT NULL DEFAULT '',
    start_date date,
    end_date date,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','paused')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_milestones (
    id text PRIMARY KEY,
    plan_id text NOT NULL REFERENCES intern_learning_plans(id) ON DELETE CASCADE,
    title text NOT NULL,
    due_date date,
    completed boolean NOT NULL DEFAULT false,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_checkins (
    id text PRIMARY KEY,
    intern_id text NOT NULL REFERENCES intern_portal_accounts(id) ON DELETE CASCADE,
    supervisor_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    note text NOT NULL,
    attendance_status text NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present','remote','late','absent')),
    checked_in_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS intern_completion_reports (
    id text PRIMARY KEY,
    intern_id text NOT NULL REFERENCES intern_portal_accounts(id) ON DELETE CASCADE,
    supervisor_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    summary text NOT NULL,
    outcome text NOT NULL,
    completed_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS recruiter_portal_accounts (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    phone text NOT NULL DEFAULT '',
    password_hash text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','disabled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS recruiter_portal_invitations (
    id text PRIMARY KEY,
    recruiter_id text NOT NULL REFERENCES recruiter_portal_accounts(id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_password_reset_tokens (
    id text PRIMARY KEY,
    account_type text NOT NULL CHECK (account_type IN ('staff','intern','recruiter')),
    account_id text NOT NULL,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS portal_password_reset_account_idx ON portal_password_reset_tokens (account_type, account_id, created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS recruiter_application_assignments (
    recruiter_id text NOT NULL REFERENCES recruiter_portal_accounts(id) ON DELETE CASCADE,
    application_id text NOT NULL REFERENCES career_applications(id) ON DELETE CASCADE,
    assigned_by text NOT NULL DEFAULT 'Administrator',
    assigned_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (recruiter_id, application_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_teams (
    id text PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE UNIQUE INDEX IF NOT EXISTS staff_teams_name_unique_idx ON staff_teams (LOWER(name))');
  await q(`CREATE TABLE IF NOT EXISTS staff_team_members (
    team_id text NOT NULL REFERENCES staff_teams(id) ON DELETE CASCADE,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (team_id, staff_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_tasks (
    id text PRIMARY KEY,
    staff_id text REFERENCES staff_portal_accounts(id) ON DELETE RESTRICT,
    team_id text REFERENCES staff_teams(id) ON DELETE RESTRICT,
    owner_staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    title text NOT NULL,
    description text NOT NULL,
    category text NOT NULL DEFAULT 'General',
    priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
    due_date date,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
  );`);
  await q('ALTER TABLE staff_portal_accounts ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT \'\'');
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS team_id text REFERENCES staff_teams(id) ON DELETE RESTRICT');
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS owner_staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL');
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT \'General\'');
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT \'normal\'');
  await q('ALTER TABLE staff_tasks ALTER COLUMN staff_id DROP NOT NULL');
  await q(`DO $$ BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = 'staff_tasks_one_assignee_check'
         AND conrelid = 'staff_tasks'::regclass
    ) THEN
      ALTER TABLE staff_tasks ADD CONSTRAINT staff_tasks_one_assignee_check
        CHECK ((staff_id IS NOT NULL) <> (team_id IS NOT NULL));
    END IF;
  END $$;`);
  await q('CREATE INDEX IF NOT EXISTS staff_tasks_staff_idx ON staff_tasks (staff_id, created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS staff_tasks_team_idx ON staff_tasks (team_id, created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS staff_tasks_due_priority_idx ON staff_tasks (due_date, priority, status)');
  await q(`DO $$ BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = 'staff_tasks_priority_check'
         AND conrelid = 'staff_tasks'::regclass
    ) THEN
      ALTER TABLE staff_tasks ADD CONSTRAINT staff_tasks_priority_check
        CHECK (priority IN ('low', 'normal', 'high'));
    END IF;
  END $$;`);
  await q(`CREATE TABLE IF NOT EXISTS staff_task_comments (
    id text PRIMARY KEY,
    task_id text NOT NULL REFERENCES staff_tasks(id) ON DELETE CASCADE,
    author_type text NOT NULL CHECK (author_type IN ('staff', 'admin')),
    author_staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    author_name text NOT NULL,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_task_comments_task_idx ON staff_task_comments (task_id, created_at)');
  await q(`CREATE TABLE IF NOT EXISTS staff_task_attachments (
    id text PRIMARY KEY,
    task_id text NOT NULL REFERENCES staff_tasks(id) ON DELETE CASCADE,
    uploaded_by_staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    uploaded_by_admin text NOT NULL DEFAULT '',
    file_name text NOT NULL,
    content_type text NOT NULL,
    byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 3145728),
    file_bytes bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_task_attachments_task_idx ON staff_task_attachments (task_id, created_at)');
  await q(`CREATE TABLE IF NOT EXISTS staff_time_entries (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE RESTRICT,
    task_id text NOT NULL REFERENCES staff_tasks(id) ON DELETE CASCADE,
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (ended_at IS NULL OR ended_at >= started_at)
  );`);
  await q('CREATE UNIQUE INDEX IF NOT EXISTS staff_time_entries_one_running_idx ON staff_time_entries (staff_id) WHERE ended_at IS NULL');
  await q('CREATE INDEX IF NOT EXISTS staff_time_entries_task_idx ON staff_time_entries (task_id, started_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_announcements (
    id text PRIMARY KEY,
    title text NOT NULL,
    body text NOT NULL,
    team_id text REFERENCES staff_teams(id) ON DELETE CASCADE,
    published boolean NOT NULL DEFAULT false,
    created_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_announcements_published_idx ON staff_announcements (published, created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_leave_requests (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE RESTRICT,
    start_date date NOT NULL,
    end_date date NOT NULL,
    reason text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewer text NOT NULL DEFAULT '',
    review_note text NOT NULL DEFAULT '',
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date)
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_leave_requests_staff_idx ON staff_leave_requests (staff_id, created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS staff_leave_requests_status_dates_idx ON staff_leave_requests (status, start_date, end_date)');
  await q(`CREATE TABLE IF NOT EXISTS staff_documents (
    id text PRIMARY KEY,
    title text NOT NULL,
    category text NOT NULL DEFAULT 'General',
    file_name text NOT NULL,
    content_type text NOT NULL,
    byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 3145728),
    file_bytes bytea NOT NULL,
    uploaded_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_documents_created_idx ON staff_documents (created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_calendar_events (
    id text PRIMARY KEY,
    title text NOT NULL,
    details text NOT NULL DEFAULT '',
    start_date date NOT NULL,
    end_date date NOT NULL,
    all_day boolean NOT NULL DEFAULT true,
    team_id text REFERENCES staff_teams(id) ON DELETE CASCADE,
    created_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date)
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_calendar_events_dates_idx ON staff_calendar_events (start_date, end_date)');
  await q(`CREATE TABLE IF NOT EXISTS staff_notifications (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL DEFAULT '',
    href text NOT NULL DEFAULT '/staff/portal',
    dedupe_key text NOT NULL UNIQUE,
    read_at timestamptz,
    email_sent_at timestamptz,
    email_claimed_at timestamptz,
    email_attempts int NOT NULL DEFAULT 0,
    email_error text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('ALTER TABLE staff_notifications ADD COLUMN IF NOT EXISTS email_claimed_at timestamptz');
  await q('CREATE INDEX IF NOT EXISTS staff_notifications_inbox_idx ON staff_notifications (staff_id, created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS staff_notifications_email_claim_idx ON staff_notifications (email_claimed_at, created_at) WHERE email_sent_at IS NULL');
  await q(`CREATE TABLE IF NOT EXISTS staff_audit_logs (
    id text PRIMARY KEY,
    actor_type text NOT NULL CHECK (actor_type IN ('admin', 'staff', 'system')),
    actor_id text NOT NULL DEFAULT '',
    actor_name text NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    summary text NOT NULL,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_audit_logs_created_idx ON staff_audit_logs (created_at DESC)');
  await q('CREATE INDEX IF NOT EXISTS staff_audit_logs_entity_idx ON staff_audit_logs (entity_type, entity_id, created_at DESC)');
  await q("ALTER TABLE staff_portal_accounts ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'staff'");
  await q("ALTER TABLE staff_portal_accounts ADD COLUMN IF NOT EXISTS skills jsonb NOT NULL DEFAULT '[]'::jsonb");
  await q(`DO $$ BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = 'staff_portal_accounts_role_check'
         AND conrelid = 'staff_portal_accounts'::regclass
    ) THEN
      ALTER TABLE staff_portal_accounts ADD CONSTRAINT staff_portal_accounts_role_check
        CHECK (role IN ('staff', 'team_lead'));
    END IF;
  END $$;`);
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS recurrence text NOT NULL DEFAULT \'\'');
  await q('ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS template_id text');
  await q(`CREATE TABLE IF NOT EXISTS staff_task_templates (
    id text PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    category text NOT NULL DEFAULT 'General',
    priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
    recurrence text NOT NULL DEFAULT '' CHECK (recurrence IN ('', 'weekly', 'monthly')),
    staff_id text REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    team_id text REFERENCES staff_teams(id) ON DELETE CASCADE,
    owner_staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    due_date date,
    next_run_date date,
    active boolean NOT NULL DEFAULT true,
    created_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('ALTER TABLE staff_task_templates ADD COLUMN IF NOT EXISTS staff_id text REFERENCES staff_portal_accounts(id) ON DELETE CASCADE');
  await q('ALTER TABLE staff_task_templates ADD COLUMN IF NOT EXISTS due_date date');
  await q('CREATE INDEX IF NOT EXISTS staff_task_templates_schedule_idx ON staff_task_templates (next_run_date) WHERE active AND recurrence <> \'\'');
  await q(`CREATE TABLE IF NOT EXISTS staff_task_dependencies (
    task_id text NOT NULL REFERENCES staff_tasks(id) ON DELETE CASCADE,
    depends_on_task_id text NOT NULL REFERENCES staff_tasks(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (task_id, depends_on_task_id),
    CHECK (task_id <> depends_on_task_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_knowledge_articles (
    id text PRIMARY KEY,
    title text NOT NULL,
    category text NOT NULL DEFAULT 'General',
    content text NOT NULL,
    published boolean NOT NULL DEFAULT true,
    version int NOT NULL DEFAULT 1,
    updated_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_knowledge_revisions (
    id text PRIMARY KEY,
    article_id text NOT NULL REFERENCES staff_knowledge_articles(id) ON DELETE CASCADE,
    version int NOT NULL,
    title text NOT NULL,
    category text NOT NULL,
    content text NOT NULL,
    edited_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (article_id, version)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_requests (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    request_type text NOT NULL CHECK (request_type IN ('expense', 'equipment')),
    title text NOT NULL,
    details text NOT NULL,
    amount numeric(12,2),
    currency text NOT NULL DEFAULT 'GHS',
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewer_note text NOT NULL DEFAULT '',
    reviewed_by text NOT NULL DEFAULT '',
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_requests_review_idx ON staff_requests (status, created_at DESC)');
  await q(`CREATE TABLE IF NOT EXISTS staff_goals (
    id text PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    title text NOT NULL,
    details text NOT NULL DEFAULT '',
    due_date date,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_goals_staff_idx ON staff_goals (staff_id, status, due_date)');
  await q(`CREATE TABLE IF NOT EXISTS staff_goal_checkins (
    id text PRIMARY KEY,
    goal_id text NOT NULL REFERENCES staff_goals(id) ON DELETE CASCADE,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    note text NOT NULL,
    progress int NOT NULL CHECK (progress BETWEEN 0 AND 100),
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_polls (
    id text PRIMARY KEY,
    question text NOT NULL,
    options jsonb NOT NULL,
    active boolean NOT NULL DEFAULT true,
    created_by text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_poll_votes (
    poll_id text NOT NULL REFERENCES staff_polls(id) ON DELETE CASCADE,
    staff_id text NOT NULL REFERENCES staff_portal_accounts(id) ON DELETE CASCADE,
    option_index int NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (poll_id, staff_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS staff_feedback (
    id text PRIMARY KEY,
    staff_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    feedback_type text NOT NULL CHECK (feedback_type IN ('suggestion', 'kudos')),
    recipient_id text REFERENCES staff_portal_accounts(id) ON DELETE SET NULL,
    message text NOT NULL,
    anonymous boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS broadcast_messages (
    id text PRIMARY KEY,
    audience text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    scheduled_at timestamptz,
    sent_at timestamptz,
    recipient_count int NOT NULL DEFAULT 0,
    sent_count int NOT NULL DEFAULT 0,
    failed_count int NOT NULL DEFAULT 0,
    created_by text NOT NULL DEFAULT 'Administrator',
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS broadcast_templates (
    id text PRIMARY KEY,
    name text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS communication_preferences (
    email text PRIMARY KEY,
    unsubscribed boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_activity (
    id text PRIMARY KEY,
    actor text NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    summary text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_comments (
    id text PRIMARY KEY,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    author text NOT NULL,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_mentions (
    id text PRIMARY KEY,
    comment_id text NOT NULL REFERENCES portal_comments(id) ON DELETE CASCADE,
    recipient_email text NOT NULL,
    notified_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_notifications (
    id text PRIMARY KEY,
    recipient_email text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    href text NOT NULL DEFAULT '',
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_roles (
    role_name text PRIMARY KEY,
    permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_sessions (
    id text PRIMARY KEY,
    account_type text NOT NULL,
    account_id text NOT NULL,
    ip_address text NOT NULL DEFAULT '',
    user_agent text NOT NULL DEFAULT '',
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_two_factor (
    account_type text NOT NULL,
    account_id text NOT NULL,
    secret text NOT NULL,
    enabled boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_type, account_id)
  );`);
  await q(`CREATE TABLE IF NOT EXISTS portal_automation_rules (
    id text PRIMARY KEY,
    name text NOT NULL,
    trigger_type text NOT NULL,
    action_type text NOT NULL,
    configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS scheduled_announcements (
    id text PRIMARY KEY,
    audience text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    send_at timestamptz NOT NULL,
    sent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q(`CREATE TABLE IF NOT EXISTS shared_library_files (
    id text PRIMARY KEY,
    title text NOT NULL,
    category text NOT NULL DEFAULT 'General',
    file_name text NOT NULL,
    content_type text NOT NULL,
    byte_size int NOT NULL,
    bytes bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await q('CREATE INDEX IF NOT EXISTS staff_feedback_created_idx ON staff_feedback (feedback_type, created_at DESC)');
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
    phone: row.phone || '',
    status: row.status,
    role: row.role || 'staff',
    skills: Array.isArray(row.skills) ? row.skills : [],
    createdAt: iso(row.created_at),
    taskCount: Number(row.task_count || 0),
    teams: Array.isArray(row.team_names) ? row.team_names : [],
  };
}

function mapStaffTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    teamId: row.team_id || '',
    ownerStaffId: row.owner_staff_id || '',
    ownerName: row.owner_name || row.staff_name || '',
    staffName: row.staff_name || '',
    staffEmail: row.staff_email || '',
    teamName: row.team_name || '',
    assigneeName: row.assignee_name || row.staff_name || row.team_name || '',
    title: row.title,
    description: row.description,
    category: row.category || 'General',
    priority: row.priority || 'normal',
    recurrence: row.recurrence || '',
    templateId: row.template_id || '',
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    status: row.status,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    completedAt: iso(row.completed_at),
    timeSeconds: Number(row.time_seconds || 0),
    timerStartedAt: iso(row.timer_started_at),
    dependency: row.dependency_id ? { id: row.dependency_id, title: row.dependency_title, status: row.dependency_status } : null,
  };
}

function mapInternAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    department: row.department || '',
    status: row.status,
    createdAt: iso(row.created_at),
  };
}

async function listInternAccounts() {
  const { rows } = await needPool().query(
    `SELECT account.*, COUNT(task.id)::int AS task_count
       FROM intern_portal_accounts account
       LEFT JOIN intern_tasks task ON task.intern_id = account.id
      GROUP BY account.id
      ORDER BY account.created_at DESC`
  );
  return rows.map((row) => ({ ...mapInternAccount(row), taskCount: Number(row.task_count || 0) }));
}

async function getInternAccount(id) {
  const { rows } = await needPool().query('SELECT * FROM intern_portal_accounts WHERE id = $1', [id]);
  return mapInternAccount(rows[0]);
}

async function getInternAuthByEmail(email) {
  const { rows } = await needPool().query(
    'SELECT * FROM intern_portal_accounts WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [email]
  );
  const row = rows[0];
  return row ? { ...mapInternAccount(row), passwordHash: row.password_hash } : null;
}

async function createInternInvitation({ id, name, email, department, tokenHash, expiresAt }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO intern_portal_accounts (id, name, email, department, status)
       VALUES ($1, $2, $3, $4, 'pending') RETURNING *`,
      [id, name, email, department || '']
    );
    await client.query(
      `INSERT INTO intern_portal_invitations (id, intern_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [newId('intern-invite'), id, tokenHash, expiresAt]
    );
    return mapInternAccount(rows[0]);
  });
}

async function acceptInternInvitation(tokenHash, passwordHash) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT invitation.id AS invitation_id, invitation.expires_at, invitation.consumed_at,
              account.*, now() AS database_now
         FROM intern_portal_invitations invitation
         JOIN intern_portal_accounts account ON account.id = invitation.intern_id
        WHERE invitation.token_hash = $1 FOR UPDATE OF invitation, account`,
      [tokenHash]
    );
    const account = rows[0];
    if (!account || account.status !== 'pending' || account.consumed_at ||
        new Date(account.expires_at).getTime() <= new Date(account.database_now).getTime()) return null;
    await client.query('UPDATE intern_portal_invitations SET consumed_at = now() WHERE id = $1', [account.invitation_id]);
    const { rows: updated } = await client.query(
      `UPDATE intern_portal_accounts SET password_hash = $2, status = 'active', updated_at = now()
        WHERE id = $1 AND status = 'pending' RETURNING *`,
      [account.id, passwordHash]
    );
    return mapInternAccount(updated[0]);
  });
}

async function setInternAccountStatus(id, status) {
  const { rows } = await needPool().query(
    `UPDATE intern_portal_accounts SET status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
    [id, status]
  );
  return mapInternAccount(rows[0]);
}

async function listInternTasks(internId) {
  const { rows } = await needPool().query(
    'SELECT * FROM intern_tasks WHERE intern_id = $1 ORDER BY due_date NULLS LAST, created_at DESC',
    [internId]
  );
  return rows.map((row) => ({
    id: row.id, internId: row.intern_id, title: row.title, description: row.description,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    status: row.status, createdAt: iso(row.created_at),
  }));
}

async function createInternTask({ id, internId, title, description, dueDate }) {
  const { rows } = await needPool().query(
    `INSERT INTO intern_tasks (id, intern_id, title, description, due_date)
     VALUES ($1, $2, $3, $4, NULLIF($5, '')::date) RETURNING *`,
    [id, internId, title, description, dueDate || '']
  );
  return listInternTasks(internId).then((items) => items.find((item) => item.id === rows[0].id));
}

async function updateInternTaskStatus(internId, taskId, status) {
  const { rows } = await needPool().query(
    `UPDATE intern_tasks SET status = $3, updated_at = now()
      WHERE id = $2 AND intern_id = $1 RETURNING *`,
    [internId, taskId, status]
  );
  return rows[0] ? (await listInternTasks(internId)).find((item) => item.id === taskId) : null;
}

async function listInternAnnouncements() {
  const { rows } = await needPool().query(
    'SELECT * FROM intern_announcements WHERE published = true ORDER BY created_at DESC'
  );
  return rows.map((row) => ({ id: row.id, title: row.title, body: row.body, createdAt: iso(row.created_at) }));
}

function mapRecruiterAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    status: row.status,
    createdAt: iso(row.created_at),
  };
}

async function listRecruiterAccounts() {
  const { rows } = await needPool().query(
    `SELECT recruiter.*, COUNT(DISTINCT assignment.application_id)::int AS applicant_count
       FROM recruiter_portal_accounts recruiter
       LEFT JOIN recruiter_application_assignments assignment ON assignment.recruiter_id = recruiter.id
      GROUP BY recruiter.id ORDER BY recruiter.created_at DESC`
  );
  return rows.map((row) => ({ ...mapRecruiterAccount(row), applicantCount: Number(row.applicant_count || 0) }));
}

async function getRecruiterAccount(id) {
  const { rows } = await needPool().query('SELECT * FROM recruiter_portal_accounts WHERE id=$1', [id]);
  return mapRecruiterAccount(rows[0]);
}

async function getRecruiterAuthByEmail(email) {
  const { rows } = await needPool().query(
    'SELECT * FROM recruiter_portal_accounts WHERE LOWER(email)=LOWER($1) LIMIT 1',
    [email]
  );
  return rows[0] ? { ...mapRecruiterAccount(rows[0]), passwordHash: rows[0].password_hash || '' } : null;
}

async function createRecruiterInvitation({ id, name, email, tokenHash, expiresAt }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO recruiter_portal_accounts (id,name,email,status)
       VALUES ($1,$2,$3,'pending') RETURNING *`,
      [id, name, email]
    );
    await client.query(
      `INSERT INTO recruiter_portal_invitations (id,recruiter_id,token_hash,expires_at)
       VALUES ($1,$2,$3,$4)`,
      [newId('recruiter-invite'), id, tokenHash, expiresAt]
    );
    return mapRecruiterAccount(rows[0]);
  });
}

async function acceptRecruiterInvitation(tokenHash, passwordHash) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT invitation.id AS invitation_id, invitation.expires_at, invitation.consumed_at,
              account.*, now() AS database_now
         FROM recruiter_portal_invitations invitation
         JOIN recruiter_portal_accounts account ON account.id=invitation.recruiter_id
        WHERE invitation.token_hash=$1 FOR UPDATE OF invitation, account`,
      [tokenHash]
    );
    const account = rows[0];
    if (!account || account.status !== 'pending' || account.consumed_at ||
        new Date(account.expires_at).getTime() <= new Date(account.database_now).getTime()) return null;
    await client.query('UPDATE recruiter_portal_invitations SET consumed_at=now() WHERE id=$1', [account.invitation_id]);
    const { rows: updated } = await client.query(
      `UPDATE recruiter_portal_accounts SET password_hash=$2,status='active',updated_at=now()
        WHERE id=$1 AND status='pending' RETURNING *`,
      [account.id, passwordHash]
    );
    return mapRecruiterAccount(updated[0]);
  });
}

async function setRecruiterAccountStatus(id, status) {
  const { rows } = await needPool().query(
    `UPDATE recruiter_portal_accounts SET status=$2,updated_at=now() WHERE id=$1 RETURNING *`,
    [id, status]
  );
  return mapRecruiterAccount(rows[0]);
}

async function createPortalPasswordReset({ accountType, email, id, tokenHash, expiresAt }) {
  const table = accountType === 'staff'
    ? 'staff_portal_accounts'
    : accountType === 'intern'
      ? 'intern_portal_accounts'
      : 'recruiter_portal_accounts';
  const { rows } = await needPool().query(
    `SELECT id, name, email FROM ${table} WHERE LOWER(email)=LOWER($1) AND status='active' LIMIT 1`,
    [email]
  );
  const account = rows[0];
  if (!account) return null;
  await needPool().query(
    `UPDATE portal_password_reset_tokens SET consumed_at=now()
      WHERE account_type=$1 AND account_id=$2 AND consumed_at IS NULL`,
    [accountType, account.id]
  );
  await needPool().query(
    `INSERT INTO portal_password_reset_tokens (id,account_type,account_id,token_hash,expires_at)
     VALUES ($1,$2,$3,$4,$5)`,
    [id, accountType, account.id, tokenHash, expiresAt]
  );
  return { id: account.id, name: account.name, email: account.email };
}

async function resetPortalPassword({ accountType, tokenHash, passwordHash }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT token.id AS token_id, token.account_id, token.expires_at, token.consumed_at, now() AS database_now
         FROM portal_password_reset_tokens token
        WHERE token.account_type=$1 AND token.token_hash=$2
        FOR UPDATE`,
      [accountType, tokenHash]
    );
    const token = rows[0];
    if (!token || token.consumed_at ||
        new Date(token.expires_at).getTime() <= new Date(token.database_now).getTime()) return null;
    const table = accountType === 'staff'
      ? 'staff_portal_accounts'
      : accountType === 'intern'
        ? 'intern_portal_accounts'
        : 'recruiter_portal_accounts';
    const { rows: updated } = await client.query(
      `UPDATE ${table} SET password_hash=$2, updated_at=now()
        WHERE id=$1 AND status='active' RETURNING id`,
      [token.account_id, passwordHash]
    );
    if (!updated[0]) return null;
    await client.query('UPDATE portal_password_reset_tokens SET consumed_at=now() WHERE id=$1', [token.token_id]);
    return { id: updated[0].id };
  });
}

async function assignCareerApplicationsToRecruiter(recruiterId, applicationIds) {
  const ids = [...new Set(applicationIds.map((value) => String(value || '').trim()).filter(Boolean))];
  if (!ids.length) return [];
  const { rows } = await needPool().query(
    `INSERT INTO recruiter_application_assignments (recruiter_id, application_id)
       SELECT $1, application.id
         FROM career_applications application
        WHERE application.id = ANY($2::text[])
       ON CONFLICT DO NOTHING
       RETURNING application_id`,
    [recruiterId, ids]
  );
  return rows.map((row) => row.application_id);
}

async function listRecruiterAssignedApplications(recruiterId) {
  const { rows } = await needPool().query(
    `SELECT application.*, posting.title AS posting_title
       FROM recruiter_application_assignments assignment
       JOIN career_applications application ON application.id=assignment.application_id
       JOIN career_postings posting ON posting.id=application.posting_id
      WHERE assignment.recruiter_id=$1
      ORDER BY application.submitted_at DESC`,
    [recruiterId]
  );
  return rows.map((row) => ({
    id: row.id,
    postingId: row.posting_id,
    postingTitle: row.posting_title,
    submittedAt: iso(row.submitted_at),
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    coverLetter: row.cover_letter || '',
    resumeFilename: row.resume_filename || '',
    hasResume: row.resume_bytes != null,
    status: row.status,
  }));
}

async function recruiterCanAccessApplication(recruiterId, applicationId) {
  const { rows } = await needPool().query(
    `SELECT 1 FROM recruiter_application_assignments
      WHERE recruiter_id=$1 AND application_id=$2`,
    [recruiterId, applicationId]
  );
  return Boolean(rows[0]);
}

async function getRecruiterApplication(recruiterId, applicationId) {
  const { rows } = await needPool().query(
    `SELECT application.*, posting.title AS posting_title
       FROM recruiter_application_assignments assignment
       JOIN career_applications application ON application.id=assignment.application_id
       JOIN career_postings posting ON posting.id=application.posting_id
      WHERE assignment.recruiter_id=$1 AND application.id=$2`,
    [recruiterId, applicationId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    postingTitle: row.posting_title,
    submittedAt: iso(row.submitted_at),
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    coverLetter: row.cover_letter || '',
    resumeFilename: row.resume_filename || '',
    hasResume: row.resume_bytes != null,
    status: row.status,
  };
}

async function getRecruiterApplicationResume(recruiterId, applicationId) {
  const { rows } = await needPool().query(
    `SELECT application.resume_filename, application.resume_content_type, application.resume_bytes
       FROM recruiter_application_assignments assignment
       JOIN career_applications application ON application.id=assignment.application_id
      WHERE assignment.recruiter_id=$1 AND application.id=$2 AND application.resume_bytes IS NOT NULL`,
    [recruiterId, applicationId]
  );
  return rows[0] ? {
    filename: rows[0].resume_filename,
    contentType: rows[0].resume_content_type,
    bytes: rows[0].resume_bytes,
  } : null;
}

async function updateRecruiterApplicationStatus(recruiterId, applicationId, status) {
  const { rows } = await needPool().query(
    `UPDATE career_applications application
        SET status=$3
      WHERE application.id=$2 AND EXISTS (
        SELECT 1 FROM recruiter_application_assignments assignment
         WHERE assignment.recruiter_id=$1 AND assignment.application_id=$2
      ) RETURNING id`,
    [recruiterId, applicationId, status]
  );
  return rows[0] ? { id: rows[0].id, status } : null;
}

async function recordBroadcast({ id, audience, subject, message, scheduledAt, recipientCount, sentCount, failedCount }) {
  const { rows } = await needPool().query(
    `INSERT INTO broadcast_messages
       (id,audience,subject,message,scheduled_at,sent_at,recipient_count,sent_count,failed_count)
     VALUES ($1,$2,$3,$4,NULLIF($5,''),CASE WHEN $5='' THEN now() ELSE NULL END,$6,$7,$8)
     RETURNING *`,
    [id, audience, subject, message, scheduledAt || '', recipientCount, sentCount, failedCount]
  );
  return rows[0];
}

async function listBroadcastMessages() {
  const { rows } = await needPool().query('SELECT * FROM broadcast_messages ORDER BY created_at DESC LIMIT 200');
  return rows.map((row) => ({
    id: row.id, audience: row.audience, subject: row.subject, message: row.message,
    scheduledAt: row.scheduled_at ? iso(row.scheduled_at) : '',
    sentAt: row.sent_at ? iso(row.sent_at) : '',
    recipientCount: row.recipient_count, sentCount: row.sent_count, failedCount: row.failed_count,
    createdAt: iso(row.created_at),
  }));
}

async function saveBroadcastTemplate({ id, name, subject, message }) {
  const { rows } = await needPool().query(
    `INSERT INTO broadcast_templates (id,name,subject,message) VALUES ($1,$2,$3,$4)
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,subject=EXCLUDED.subject,message=EXCLUDED.message,updated_at=now()
     RETURNING *`,
    [id, name, subject, message]
  );
  return rows[0];
}

async function listBroadcastTemplates() {
  const { rows } = await needPool().query('SELECT * FROM broadcast_templates ORDER BY updated_at DESC');
  return rows.map((row) => ({ id: row.id, name: row.name, subject: row.subject, message: row.message }));
}

async function setCommunicationPreference(email, unsubscribed) {
  await needPool().query(
    `INSERT INTO communication_preferences (email,unsubscribed) VALUES (LOWER($1),$2)
     ON CONFLICT (email) DO UPDATE SET unsubscribed=EXCLUDED.unsubscribed,updated_at=now()`,
    [email, unsubscribed]
  );
}

async function recordPortalActivity({ id, actor, action, entityType, entityId, summary }) {
  await needPool().query(
    'INSERT INTO portal_activity (id,actor,action,entity_type,entity_id,summary) VALUES ($1,$2,$3,$4,$5,$6)',
    [id, actor, action, entityType, entityId, summary]
  );
}

async function listPortalActivity(limit = 100) {
  const { rows } = await needPool().query(
    'SELECT * FROM portal_activity ORDER BY created_at DESC LIMIT $1',
    [Math.min(Math.max(Number(limit) || 100, 1), 500)]
  );
  return rows.map((row) => ({
    id: row.id, actor: row.actor, action: row.action, entityType: row.entity_type,
    entityId: row.entity_id, summary: row.summary, createdAt: iso(row.created_at),
  }));
}

async function addPortalComment({ id, entityType, entityId, author, body }) {
  const { rows } = await needPool().query(
    `INSERT INTO portal_comments (id,entity_type,entity_id,author,body)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [id, entityType, entityId, author, body]
  );
  return rows[0];
}

async function listPortalComments(entityType, entityId) {
  const { rows } = await needPool().query(
    'SELECT * FROM portal_comments WHERE entity_type=$1 AND entity_id=$2 ORDER BY created_at',
    [entityType, entityId]
  );
  return rows.map((row) => ({ id: row.id, entityType, entityId, author: row.author, body: row.body, createdAt: iso(row.created_at) }));
}

async function createPortalNotification({ id, recipientEmail, title, body, href }) {
  const { rows } = await needPool().query(
    'INSERT INTO portal_notifications (id,recipient_email,title,body,href) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [id, recipientEmail, title, body, href]
  );
  return rows[0];
}

async function savePortalPermissions(roleName, permissions) {
  await needPool().query(
    `INSERT INTO portal_roles (role_name,permissions) VALUES ($1,$2::jsonb)
     ON CONFLICT (role_name) DO UPDATE SET permissions=EXCLUDED.permissions,updated_at=now()`,
    [roleName, JSON.stringify(permissions)]
  );
  return { roleName, permissions };
}

async function listPortalRoles() {
  const { rows } = await needPool().query('SELECT * FROM portal_roles ORDER BY role_name');
  return rows.map((row) => ({ roleName: row.role_name, permissions: row.permissions || [] }));
}

async function recordPortalSession({ id, accountType, accountId, ipAddress, userAgent, expiresAt }) {
  await needPool().query(
    `INSERT INTO portal_sessions (id,account_type,account_id,ip_address,user_agent,expires_at)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, accountType, accountId, ipAddress || '', userAgent || '', expiresAt]
  );
}

async function revokePortalSessions(accountType, accountId) {
  await needPool().query(
    'UPDATE portal_sessions SET revoked_at=now() WHERE account_type=$1 AND account_id=$2 AND revoked_at IS NULL',
    [accountType, accountId]
  );
}

async function saveAutomationRule({ id, name, triggerType, actionType, configuration, active }) {
  const { rows } = await needPool().query(
    `INSERT INTO portal_automation_rules (id,name,trigger_type,action_type,configuration,active)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6)
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,trigger_type=EXCLUDED.trigger_type,
       action_type=EXCLUDED.action_type,configuration=EXCLUDED.configuration,active=EXCLUDED.active
     RETURNING *`,
    [id, name, triggerType, actionType, JSON.stringify(configuration || {}), active !== false]
  );
  return rows[0];
}

async function listAutomationRules() {
  const { rows } = await needPool().query('SELECT * FROM portal_automation_rules ORDER BY created_at DESC');
  return rows.map((row) => ({
    id: row.id, name: row.name, triggerType: row.trigger_type, actionType: row.action_type,
    configuration: row.configuration || {}, active: row.active,
  }));
}

async function scheduleAnnouncement({ id, audience, title, body, sendAt }) {
  const { rows } = await needPool().query(
    'INSERT INTO scheduled_announcements (id,audience,title,body,send_at) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [id, audience, title, body, sendAt]
  );
  return rows[0];
}

async function listPortalNotifications(recipientEmail) {
  const { rows } = await needPool().query(
    'SELECT * FROM portal_notifications WHERE recipient_email=LOWER($1) ORDER BY created_at DESC',
    [recipientEmail]
  );
  return rows.map((row) => ({
    id: row.id, title: row.title, body: row.body, href: row.href,
    readAt: row.read_at ? iso(row.read_at) : '', createdAt: iso(row.created_at),
  }));
}

async function getManagementReports() {
  const [interns, staff, applications, overdueTasks, openTasks] = await Promise.all([
    needPool().query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active FROM intern_portal_accounts`),
    needPool().query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active FROM staff_portal_accounts`),
    needPool().query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='new')::int AS new_count, COUNT(*) FILTER (WHERE status='shortlisted')::int AS shortlisted FROM career_applications`),
    needPool().query(`SELECT COUNT(*)::int AS total FROM staff_tasks WHERE status <> 'completed' AND due_date IS NOT NULL AND due_date < CURRENT_DATE`),
    needPool().query(`SELECT COUNT(*)::int AS total FROM staff_tasks WHERE status <> 'completed'`),
  ]);
  return {
    interns: interns.rows[0],
    staff: staff.rows[0],
    applications: applications.rows[0],
    overdueTasks: overdueTasks.rows[0].total,
    openTasks: openTasks.rows[0].total,
  };
}

async function listInternLearningPlans(internId = '') {
  const { rows } = await needPool().query(
    `SELECT plan.*, account.name AS intern_name, supervisor.name AS supervisor_name,
            COALESCE(JSON_AGG(JSON_BUILD_OBJECT(
              'id', milestone.id, 'title', milestone.title, 'dueDate', milestone.due_date,
              'completed', milestone.completed, 'completedAt', milestone.completed_at
            ) ORDER BY milestone.due_date NULLS LAST, milestone.created_at) FILTER (WHERE milestone.id IS NOT NULL), '[]'::json) AS milestones
       FROM intern_learning_plans plan
       JOIN intern_portal_accounts account ON account.id = plan.intern_id
       LEFT JOIN staff_portal_accounts supervisor ON supervisor.id = plan.supervisor_id
       LEFT JOIN intern_milestones milestone ON milestone.plan_id = plan.id
      WHERE $1 = '' OR plan.intern_id = $1
      GROUP BY plan.id, account.name, supervisor.name
      ORDER BY plan.created_at DESC`,
    [internId]
  );
  return rows.map((row) => ({
    id: row.id, internId: row.intern_id, internName: row.intern_name,
    supervisorId: row.supervisor_id || '', supervisorName: row.supervisor_name || '',
    title: row.title, objectives: row.objectives,
    startDate: row.start_date ? String(row.start_date).slice(0, 10) : '',
    endDate: row.end_date ? String(row.end_date).slice(0, 10) : '',
    status: row.status, milestones: row.milestones || [],
  }));
}

async function createInternLearningPlan({ id, internId, supervisorId, title, objectives, startDate, endDate }) {
  const { rows } = await needPool().query(
    `INSERT INTO intern_learning_plans (id, intern_id, supervisor_id, title, objectives, start_date, end_date)
     VALUES ($1,$2,NULLIF($3,''),$4,$5,NULLIF($6,''),NULLIF($7,'')) RETURNING *`,
    [id, internId, supervisorId || '', title, objectives, startDate || '', endDate || '']
  );
  return rows[0] ? (await listInternLearningPlans(internId)).find((item) => item.id === id) : null;
}

async function addInternMilestone({ id, planId, title, dueDate }) {
  const { rows } = await needPool().query(
    `INSERT INTO intern_milestones (id, plan_id, title, due_date)
     VALUES ($1,$2,$3,NULLIF($4,'')::date) RETURNING *`,
    [id, planId, title, dueDate || '']
  );
  return rows[0] ? { id: rows[0].id, planId, title: rows[0].title, dueDate: rows[0].due_date ? String(rows[0].due_date).slice(0, 10) : '', completed: false } : null;
}

async function listInternCheckins(internId = '') {
  const { rows } = await needPool().query(
    `SELECT checkin.*, account.name AS intern_name, supervisor.name AS supervisor_name
       FROM intern_checkins checkin
       JOIN intern_portal_accounts account ON account.id = checkin.intern_id
       LEFT JOIN staff_portal_accounts supervisor ON supervisor.id = checkin.supervisor_id
      WHERE $1 = '' OR checkin.intern_id = $1
      ORDER BY checked_in_at DESC`,
    [internId]
  );
  return rows.map((row) => ({
    id: row.id, internId: row.intern_id, internName: row.intern_name,
    supervisorId: row.supervisor_id || '', supervisorName: row.supervisor_name || '',
    note: row.note, attendanceStatus: row.attendance_status,
    checkedInAt: iso(row.checked_in_at),
  }));
}

async function createInternCheckin({ id, internId, supervisorId, note, attendanceStatus }) {
  const { rows } = await needPool().query(
    `INSERT INTO intern_checkins (id, intern_id, supervisor_id, note, attendance_status)
     VALUES ($1,$2,NULLIF($3,''),$4,$5) RETURNING *`,
    [id, internId, supervisorId || '', note, attendanceStatus]
  );
  return rows[0] ? (await listInternCheckins(internId)).find((item) => item.id === id) : null;
}

async function createInternCompletionReport({ id, internId, supervisorId, summary, outcome }) {
  const { rows } = await needPool().query(
    `INSERT INTO intern_completion_reports (id, intern_id, supervisor_id, summary, outcome)
     VALUES ($1,$2,NULLIF($3,''),$4,$5) RETURNING *`,
    [id, internId, supervisorId || '', summary, outcome]
  );
  return rows[0] ? {
    id: rows[0].id, internId, summary, outcome,
    completedAt: iso(rows[0].completed_at),
  } : null;
}

async function listStaffPortalAccounts() {
  const { rows } = await needPool().query(
    `SELECT account.*, COUNT(DISTINCT task.id)::int AS task_count,
            COALESCE(ARRAY_AGG(DISTINCT team.name) FILTER (WHERE team.id IS NOT NULL), '{}') AS team_names
       FROM staff_portal_accounts account
       LEFT JOIN staff_tasks task ON task.staff_id = account.id OR EXISTS (
         SELECT 1 FROM staff_team_members assigned_team
          WHERE assigned_team.team_id = task.team_id AND assigned_team.staff_id = account.id
       )
       LEFT JOIN staff_team_members membership ON membership.staff_id = account.id
       LEFT JOIN staff_teams team ON team.id = membership.team_id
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
    `SELECT id, name, email, password_hash, status, role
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
    role: rows[0].role || 'staff',
  };
}

async function setStaffPortalAccountRole(id, role) {
  const { rows } = await needPool().query(
    `UPDATE staff_portal_accounts SET role = $2, updated_at = now()
      WHERE id = $1 AND status IN ('active', 'disabled')
      RETURNING *`,
    [id, role]
  );
  return mapStaffPortalAccount(rows[0]);
}

async function getStaffLeadTeamIds(staffId) {
  const { rows } = await needPool().query(
    `SELECT team.id, team.name
       FROM staff_portal_accounts account
       JOIN staff_team_members membership ON membership.staff_id = account.id
       JOIN staff_teams team ON team.id = membership.team_id
      WHERE account.id = $1 AND account.status = 'active' AND account.role = 'team_lead'
      ORDER BY LOWER(team.name)`,
    [staffId]
  );
  return rows.map((row) => ({ id: row.id, name: row.name }));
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
    `SELECT task.*, account.name AS staff_name, account.email AS staff_email,
            team.name AS team_name, owner.name AS owner_name,
            COALESCE(account.name, team.name) AS assignee_name,
            duration.time_seconds, dependency.id AS dependency_id,
            dependency.title AS dependency_title, dependency.status AS dependency_status
       FROM staff_tasks task
       LEFT JOIN staff_portal_accounts account ON account.id = task.staff_id
       LEFT JOIN staff_teams team ON team.id = task.team_id
       LEFT JOIN staff_portal_accounts owner ON owner.id = task.owner_staff_id
       LEFT JOIN LATERAL (
         SELECT FLOOR(COALESCE(SUM(
           CASE WHEN ended_at IS NULL THEN EXTRACT(EPOCH FROM (now() - started_at))
                ELSE EXTRACT(EPOCH FROM (ended_at - started_at)) END
         ), 0))::int AS time_seconds
           FROM staff_time_entries WHERE task_id = task.id
       ) duration ON true
       LEFT JOIN LATERAL (
         SELECT prerequisite.id, prerequisite.title, prerequisite.status
           FROM staff_task_dependencies link
           JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = task.id
          ORDER BY prerequisite.created_at DESC
          LIMIT 1
       ) dependency ON true
      ORDER BY task.created_at DESC`
  );
  return rows.map(mapStaffTask);
}

async function getStaffPortalOverview() {
  const { rows } = await needPool().query(
    `SELECT
       (SELECT COUNT(*)::int FROM staff_portal_accounts WHERE status = 'active') AS active_staff,
       (SELECT COUNT(*)::int FROM staff_tasks WHERE status <> 'completed') AS open_tasks,
       (SELECT COUNT(*)::int FROM staff_tasks
         WHERE status <> 'completed' AND due_date < CURRENT_DATE) AS overdue_tasks,
       (SELECT COUNT(*)::int FROM staff_tasks
         WHERE status <> 'completed' AND due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7) AS due_next_week,
       (SELECT COUNT(*)::int FROM staff_leave_requests WHERE status = 'pending') AS pending_leave,
       (SELECT COUNT(*)::int FROM staff_teams) AS team_count,
       (SELECT COALESCE(SUM(
         CASE WHEN ended_at IS NULL THEN EXTRACT(EPOCH FROM (now() - started_at))
              ELSE EXTRACT(EPOCH FROM (ended_at - started_at)) END
       ), 0)::bigint FROM staff_time_entries) AS tracked_seconds`
  );
  const row = rows[0];
  return {
    activeStaff: Number(row.active_staff),
    openTasks: Number(row.open_tasks),
    overdueTasks: Number(row.overdue_tasks),
    dueNextWeek: Number(row.due_next_week),
    pendingLeave: Number(row.pending_leave),
    teamCount: Number(row.team_count),
    trackedSeconds: Number(row.tracked_seconds),
  };
}

async function listStaffWorkload() {
  const { rows } = await needPool().query(
    `WITH assigned_tasks AS (
       SELECT task.staff_id, task.id, task.status, task.due_date
         FROM staff_tasks task
        WHERE task.staff_id IS NOT NULL
       UNION ALL
       SELECT membership.staff_id, task.id, task.status, task.due_date
         FROM staff_tasks task
         JOIN staff_team_members membership ON membership.team_id = task.team_id
     ), task_times AS (
       SELECT task_id, FLOOR(SUM(
         CASE WHEN ended_at IS NULL THEN EXTRACT(EPOCH FROM (now() - started_at))
              ELSE EXTRACT(EPOCH FROM (ended_at - started_at)) END
       ))::bigint AS tracked_seconds
         FROM staff_time_entries
        GROUP BY task_id
     )
     SELECT account.id, account.name,
            COUNT(assigned.id) FILTER (WHERE assigned.status <> 'completed')::int AS open_tasks,
            COUNT(assigned.id) FILTER (
              WHERE assigned.status <> 'completed' AND assigned.due_date < CURRENT_DATE
            )::int AS overdue_tasks,
            COUNT(assigned.id) FILTER (
              WHERE assigned.status <> 'completed'
                AND assigned.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7
            )::int AS due_next_week,
            COALESCE(SUM(task_times.tracked_seconds) FILTER (WHERE assigned.id IS NOT NULL), 0)::bigint AS tracked_seconds
       FROM staff_portal_accounts account
       LEFT JOIN assigned_tasks assigned ON assigned.staff_id = account.id
       LEFT JOIN task_times ON task_times.task_id = assigned.id
      WHERE account.status = 'active'
      GROUP BY account.id
      ORDER BY open_tasks DESC, overdue_tasks DESC, LOWER(account.name)`
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    openTasks: Number(row.open_tasks),
    overdueTasks: Number(row.overdue_tasks),
    dueNextWeek: Number(row.due_next_week),
    trackedSeconds: Number(row.tracked_seconds),
  }));
}

async function createStaffTask({
  id,
  staffId,
  teamId,
  ownerStaffId,
  title,
  description,
  category,
  priority,
  dueDate,
  dependencyId,
  recurrence,
  templateId,
}) {
  const recurrenceTemplateId = templateId || (recurrence && ['weekly', 'monthly'].includes(recurrence)
    ? newId('staff-template')
    : '');
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO staff_tasks
         (id, staff_id, team_id, owner_staff_id, title, description, category, priority, due_date, recurrence, template_id)
       SELECT $1, account.id, NULL, account.id, $4, $5, $8, $7, NULLIF($6, '')::date, $10, NULLIF($11, '')
         FROM staff_portal_accounts account
        WHERE account.id = $2 AND account.status = 'active' AND $3 = ''
       UNION ALL
       SELECT $1, NULL, team.id, owner.id, $4, $5, $8, $7, NULLIF($6, '')::date, $10, NULLIF($11, '')
         FROM staff_teams team
         JOIN staff_portal_accounts owner ON owner.id = $9 AND owner.status = 'active'
         JOIN staff_team_members membership ON membership.team_id = team.id AND membership.staff_id = owner.id
        WHERE team.id = $3 AND $2 = ''
       RETURNING *`,
      [
        id, staffId || '', teamId || '', title, description, dueDate || '',
        priority || 'normal', category || 'General', ownerStaffId || '',
        recurrence || '', recurrenceTemplateId,
      ]
    );
    if (!rows[0]) return null;
    if (dependencyId) {
      const { rowCount } = await client.query(
        `INSERT INTO staff_task_dependencies (task_id, depends_on_task_id)
         SELECT $1, prerequisite.id
           FROM staff_tasks prerequisite
          WHERE prerequisite.id = $2 AND prerequisite.id <> $1`,
        [id, dependencyId]
      );
      if (!rowCount) throw new Error('The selected prerequisite task was not found.');
    }
    if (recurrence && ['weekly', 'monthly'].includes(recurrence)) {
      const nextRun = dueDate || new Date().toISOString().slice(0, 10);
      const interval = recurrence === 'weekly' ? '7 days' : '1 month';
      await client.query(
        `INSERT INTO staff_task_templates
           (id, title, description, category, priority, recurrence, staff_id, team_id, owner_staff_id, next_run_date, created_by)
           SELECT $1, $2, $3, $4, $5, $6, task.staff_id, task.team_id, task.owner_staff_id,
                (COALESCE(task.due_date, CURRENT_DATE) + $7::interval)::date, 'Administrator'
           FROM staff_tasks task WHERE task.id = $8`,
        [recurrenceTemplateId, title, description, category || 'General', priority || 'normal', recurrence, interval, id]
      );
    }
    const { rows: taskRows } = await client.query(
      `SELECT task.*, account.name AS staff_name, account.email AS staff_email,
              team.name AS team_name, owner.name AS owner_name,
              COALESCE(account.name, team.name) AS assignee_name
         FROM staff_tasks task
         LEFT JOIN staff_portal_accounts account ON account.id = task.staff_id
         LEFT JOIN staff_teams team ON team.id = task.team_id
         LEFT JOIN staff_portal_accounts owner ON owner.id = task.owner_staff_id
        WHERE task.id = $1`,
      [id]
    );
    return mapStaffTask(taskRows[0]);
  });
}

async function createStaffTaskTemplate({ id, title, description, category, priority, recurrence, dueDate, staffId, teamId, ownerStaffId, createdBy }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_task_templates
       (id, title, description, category, priority, recurrence, staff_id, team_id, owner_staff_id, due_date, next_run_date, created_by)
     SELECT $1, $2, $3, $4, $5, $6, account.id, NULL, account.id, NULLIF($10, '')::date,
            CASE WHEN $6 = '' THEN NULL WHEN $6 = 'weekly' THEN CURRENT_DATE + 7 ELSE (CURRENT_DATE + interval '1 month')::date END, $11
       FROM staff_portal_accounts account
      WHERE $7 <> '' AND account.id = $7 AND account.status = 'active' AND $8 = ''
     UNION ALL
     SELECT $1, $2, $3, $4, $5, $6, NULL, team.id, owner.id, NULLIF($10, '')::date,
            CASE WHEN $6 = '' THEN NULL WHEN $6 = 'weekly' THEN CURRENT_DATE + 7 ELSE (CURRENT_DATE + interval '1 month')::date END, $11
       FROM staff_teams team
       JOIN staff_portal_accounts owner ON owner.id = $9 AND owner.status = 'active'
       JOIN staff_team_members membership ON membership.team_id = team.id AND membership.staff_id = owner.id
      WHERE $8 <> '' AND team.id = $8
     RETURNING *`,
    [id, title, description, category || 'General', priority || 'normal', recurrence || '', staffId || '', teamId || '', ownerStaffId || '', dueDate || '', createdBy]
  );
  return mapStaffTaskTemplate(rows[0]);
}

async function listStaffTaskTemplates() {
  const { rows } = await needPool().query(
    `SELECT template.*, team.name AS team_name, account.name AS staff_name
       FROM staff_task_templates template
       LEFT JOIN staff_teams team ON team.id = template.team_id
       LEFT JOIN staff_portal_accounts account ON account.id = template.staff_id
      WHERE template.active
      ORDER BY template.created_at DESC`
  );
  return rows.map(mapStaffTaskTemplate);
}

async function deleteStaffTaskTemplate(id) {
  const { rowCount } = await needPool().query('UPDATE staff_task_templates SET active = false WHERE id = $1 AND active', [id]);
  return rowCount > 0;
}

async function createTaskFromStaffTemplate(templateId, taskId) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM staff_task_templates WHERE id = $1 AND active FOR UPDATE`,
      [templateId]
    );
    const template = rows[0];
    if (!template) return null;
    const { rows: tasks } = await client.query(
      `INSERT INTO staff_tasks (id, staff_id, team_id, owner_staff_id, title, description, category, priority, due_date, recurrence, template_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               CASE WHEN $9 = '' AND NULLIF($11, '') IS NOT NULL THEN NULLIF($11, '')::date ELSE CURRENT_DATE END,
               $9, $10)
       RETURNING *`,
      [taskId, template.staff_id, template.team_id, template.owner_staff_id, template.title, template.description, template.category, template.priority, template.recurrence, template.id, template.due_date ? String(template.due_date).slice(0, 10) : '']
    );
    if (template.recurrence) {
      await client.query(
        `UPDATE staff_task_templates
            SET next_run_date = CASE WHEN recurrence = 'weekly' THEN CURRENT_DATE + 7 ELSE (CURRENT_DATE + interval '1 month')::date END
          WHERE id = $1`,
        [templateId]
      );
    }
    return mapStaffTask(tasks[0]);
  });
}

async function generateRecurringStaffTasks(today = new Date().toISOString().slice(0, 10)) {
  return withTransaction(async (client) => {
    const { rows: templates } = await client.query(
      `SELECT * FROM staff_task_templates
        WHERE active AND recurrence <> '' AND next_run_date <= $1::date
        ORDER BY next_run_date, created_at
        FOR UPDATE SKIP LOCKED`,
      [today]
    );
    const created = [];
    for (const template of templates) {
      const { rows } = await client.query(
        `INSERT INTO staff_tasks
           (id, staff_id, team_id, owner_staff_id, title, description, category, priority, due_date, recurrence, template_id)
         SELECT $1, template.staff_id, template.team_id, template.owner_staff_id,
                template.title, template.description, template.category, template.priority,
                template.next_run_date, template.recurrence, template.id
           FROM staff_task_templates template
          WHERE template.id = $2
            AND ((template.staff_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM staff_portal_accounts WHERE id = template.staff_id AND status = 'active'
            )) OR (template.team_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM staff_teams team
               WHERE team.id = template.team_id
                 AND EXISTS (
                   SELECT 1
                     FROM staff_team_members membership
                     JOIN staff_portal_accounts member ON member.id = membership.staff_id AND member.status = 'active'
                    WHERE membership.team_id = team.id
                 )
            )))
         RETURNING *`,
        [newId('staff-task'), template.id]
      );
      if (rows[0]) created.push(rows[0]);
      await client.query(
        `UPDATE staff_task_templates
            SET next_run_date = CASE WHEN recurrence = 'weekly' THEN next_run_date + 7 ELSE (next_run_date + interval '1 month')::date END
          WHERE id = $1`,
        [template.id]
      );
    }
    return created.map(mapStaffTask);
  });
}

async function updateStaffTaskStatus(taskId, status) {
  const { rows } = await needPool().query(
    `UPDATE staff_tasks
        SET status = $2, updated_at = now(),
            completed_at = CASE WHEN $2 = 'completed' THEN COALESCE(completed_at, now()) ELSE NULL END
      WHERE id = $1
        AND ($2 = 'pending' OR NOT EXISTS (
          SELECT 1 FROM staff_task_dependencies link
          JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = staff_tasks.id AND prerequisite.status <> 'completed'
        ))
      RETURNING *`,
    [taskId, status]
  );
  return mapStaffTask(rows[0]);
}

async function updateTeamLeadStaffTaskStatus(staffId, taskId, status) {
  const { rows } = await needPool().query(
    `UPDATE staff_tasks task
        SET status = $3, updated_at = now(),
            completed_at = CASE WHEN $3 = 'completed' THEN COALESCE(task.completed_at, now()) ELSE NULL END
      WHERE task.id = $1 AND EXISTS (
        SELECT 1 FROM staff_portal_accounts account
        JOIN staff_team_members membership ON membership.staff_id = account.id AND membership.team_id = task.team_id
        WHERE account.id = $2 AND account.role = 'team_lead' AND account.status = 'active'
      )
        AND ($3 = 'pending' OR NOT EXISTS (
          SELECT 1 FROM staff_task_dependencies link
          JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = task.id AND prerequisite.status <> 'completed'
        ))
      RETURNING task.*`,
    [taskId, staffId, status]
  );
  return mapStaffTask(rows[0]);
}

async function getStaffTeamTask(staffId, taskId) {
  const { rows } = await needPool().query(
    `SELECT task.id, task.title, task.status
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.id = $1 AND account.role = 'team_lead' AND account.status = 'active'
       JOIN staff_team_members membership ON membership.team_id = task.team_id AND membership.staff_id = account.id
      WHERE task.id = $2`,
    [staffId, taskId]
  );
  return rows[0] || null;
}

async function getStaffTaskAssignees(taskId) {
  const { rows } = await needPool().query(
    `SELECT account.id, account.name, account.email
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.status = 'active'
      WHERE task.id = $1
        AND (task.staff_id = account.id OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = account.id
        ))
      ORDER BY account.name`,
    [taskId]
  );
  return rows.map((row) => ({ id: row.id, name: row.name, email: row.email }));
}

async function getStaffNotificationRecipients(teamId = '') {
  const { rows } = await needPool().query(
    `SELECT account.id, account.name, account.email
       FROM staff_portal_accounts account
      WHERE account.status = 'active'
        AND ($1 = '' OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = $1 AND membership.staff_id = account.id
        ))
      ORDER BY account.name`,
    [teamId]
  );
  return rows.map((row) => ({ id: row.id, name: row.name, email: row.email }));
}

async function listStaffTaskReminderCandidates() {
  const { rows } = await needPool().query(
    `SELECT task.id AS task_id, task.title, task.due_date, task.priority,
            account.id AS staff_id, account.name, account.email
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.status = 'active'
      WHERE task.status <> 'completed'
        AND task.due_date <= CURRENT_DATE + 1
        AND (task.staff_id = account.id OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = account.id
        ))
      ORDER BY task.due_date, task.title, account.name`
  );
  return rows.map((row) => ({
    taskId: row.task_id,
    title: row.title,
    dueDate: String(row.due_date).slice(0, 10),
    priority: row.priority,
    staffId: row.staff_id,
    name: row.name,
    email: row.email,
  }));
}

async function listStaffWeeklyTaskSummaries() {
  const { rows } = await needPool().query(
    `WITH assigned_tasks AS (
       SELECT task.staff_id, task.id, task.status, task.due_date
         FROM staff_tasks task WHERE task.staff_id IS NOT NULL
       UNION ALL
       SELECT membership.staff_id, task.id, task.status, task.due_date
         FROM staff_tasks task
         JOIN staff_team_members membership ON membership.team_id = task.team_id
     )
     SELECT account.id, account.name, account.email,
            COUNT(assigned.id) FILTER (WHERE assigned.status <> 'completed')::int AS open_tasks,
            COUNT(assigned.id) FILTER (
              WHERE assigned.status <> 'completed' AND assigned.due_date < CURRENT_DATE
            )::int AS overdue_tasks,
            COUNT(assigned.id) FILTER (
              WHERE assigned.status <> 'completed'
                AND assigned.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7
            )::int AS due_next_week
       FROM staff_portal_accounts account
       LEFT JOIN assigned_tasks assigned ON assigned.staff_id = account.id
      WHERE account.status = 'active'
      GROUP BY account.id
      ORDER BY account.name`
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    openTasks: Number(row.open_tasks),
    overdueTasks: Number(row.overdue_tasks),
    dueNextWeek: Number(row.due_next_week),
  }));
}

async function createStaffNotifications(notifications) {
  if (!Array.isArray(notifications) || !notifications.length) return [];
  const rowsToInsert = notifications.map((notification) => ({
    id: notification.id || newId('staff-notification'),
    staffId: notification.staffId,
    type: notification.type,
    title: notification.title,
    body: notification.body || '',
    href: notification.href || '/staff/portal',
    dedupeKey: notification.dedupeKey || newId('staff-notification-key'),
  }));
  const { rows } = await needPool().query(
    `WITH input AS (
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[],
                            $5::text[], $6::text[], $7::text[])
         AS item(id, staff_id, type, title, body, href, dedupe_key)
     ), inserted AS (
       INSERT INTO staff_notifications (id, staff_id, type, title, body, href, dedupe_key)
       SELECT item.id, account.id, item.type, item.title, item.body, item.href, item.dedupe_key
         FROM input item
         JOIN staff_portal_accounts account ON account.id = item.staff_id AND account.status = 'active'
       ON CONFLICT (dedupe_key) DO NOTHING
       RETURNING *
     )
     SELECT inserted.*, account.name, account.email
       FROM inserted
       JOIN staff_portal_accounts account ON account.id = inserted.staff_id
      ORDER BY inserted.created_at`,
    [
      rowsToInsert.map((item) => item.id),
      rowsToInsert.map((item) => item.staffId),
      rowsToInsert.map((item) => item.type),
      rowsToInsert.map((item) => item.title),
      rowsToInsert.map((item) => item.body),
      rowsToInsert.map((item) => item.href),
      rowsToInsert.map((item) => item.dedupeKey),
    ]
  );
  return rows.map(mapStaffNotification);
}

async function listStaffNotifications(staffId, limit = 100) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 100));
  const { rows } = await needPool().query(
    `SELECT notification.*, account.name, account.email
       FROM staff_notifications notification
       JOIN staff_portal_accounts account ON account.id = notification.staff_id
      WHERE notification.staff_id = $1
      ORDER BY notification.created_at DESC
      LIMIT $2`,
    [staffId, safeLimit]
  );
  const { rows: unread } = await needPool().query(
    'SELECT COUNT(*)::int AS count FROM staff_notifications WHERE staff_id = $1 AND read_at IS NULL',
    [staffId]
  );
  return { notifications: rows.map(mapStaffNotification), unreadCount: Number(unread[0].count) };
}

async function markStaffNotificationRead(staffId, notificationId = '') {
  const { rowCount } = await needPool().query(
    `UPDATE staff_notifications SET read_at = COALESCE(read_at, now())
      WHERE staff_id = $1 AND ($2 = '' OR id = $2) AND read_at IS NULL`,
    [staffId, notificationId]
  );
  return rowCount;
}

async function claimPendingStaffNotificationEmails(limit = 100) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 100));
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `WITH pending AS (
         SELECT notification.id
           FROM staff_notifications notification
           JOIN staff_portal_accounts account ON account.id = notification.staff_id
          WHERE notification.email_sent_at IS NULL
            AND notification.email_attempts < 5
             AND (notification.email_claimed_at IS NULL
               OR notification.email_claimed_at < now() - interval '15 minutes')
            AND account.status = 'active'
          ORDER BY notification.created_at
          LIMIT $1
          FOR UPDATE OF notification SKIP LOCKED
       ), claimed AS (
         UPDATE staff_notifications notification
            SET email_attempts = notification.email_attempts + 1,
                email_claimed_at = now(),
                email_error = ''
           FROM pending
          WHERE notification.id = pending.id
          RETURNING notification.*
       )
       SELECT claimed.*, account.name, account.email
         FROM claimed
         JOIN staff_portal_accounts account ON account.id = claimed.staff_id
        ORDER BY claimed.created_at`,
      [safeLimit]
    );
    return rows.map(mapStaffNotification);
  });
}

async function claimStaffNotificationEmailsByIds(ids) {
  if (!Array.isArray(ids) || !ids.length) return [];
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `WITH claimed AS (
         UPDATE staff_notifications notification
            SET email_attempts = notification.email_attempts + 1,
                email_claimed_at = now(),
                email_error = ''
           FROM staff_portal_accounts account
          WHERE notification.id = ANY($1::text[])
            AND notification.staff_id = account.id
            AND notification.email_sent_at IS NULL
            AND notification.email_attempts < 5
            AND (notification.email_claimed_at IS NULL
              OR notification.email_claimed_at < now() - interval '15 minutes')
            AND account.status = 'active'
          RETURNING notification.*
       )
       SELECT claimed.*, account.name, account.email
         FROM claimed
         JOIN staff_portal_accounts account ON account.id = claimed.staff_id
        ORDER BY claimed.created_at`,
      [ids]
    );
    return rows.map(mapStaffNotification);
  });
}

async function setStaffNotificationEmailResult(id, sent, error = '') {
  const { rowCount } = await needPool().query(
    `UPDATE staff_notifications
        SET email_sent_at = CASE WHEN $2 THEN now() ELSE email_sent_at END,
            email_claimed_at = NULL,
            email_error = CASE WHEN $2 THEN '' ELSE LEFT($3, 1000) END
      WHERE id = $1`,
    [id, sent, error]
  );
  return rowCount > 0;
}

async function recordStaffAuditLog({
  id,
  actorType,
  actorId = '',
  actorName,
  action,
  entityType,
  entityId,
  summary,
  metadata = {},
}) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_audit_logs
       (id, actor_type, actor_id, actor_name, action, entity_type, entity_id, summary, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
     RETURNING *`,
    [
      id || newId('staff-audit'),
      actorType,
      actorId,
      actorName,
      action,
      entityType,
      entityId,
      summary,
      JSON.stringify(metadata),
    ]
  );
  return mapStaffAuditLog(rows[0]);
}

async function listStaffAuditLogs(limit = 100, search = '') {
  const safeLimit = Math.max(1, Math.min(500, Number(limit) || 100));
  const query = String(search || '').trim();
  const { rows } = await needPool().query(
    `SELECT * FROM staff_audit_logs
      WHERE $1 = '' OR summary ILIKE '%' || $1 || '%'
        OR actor_name ILIKE '%' || $1 || '%'
        OR action ILIKE '%' || $1 || '%'
        OR entity_type ILIKE '%' || $1 || '%'
      ORDER BY created_at DESC
      LIMIT $2`,
    [query, safeLimit]
  );
  return rows.map(mapStaffAuditLog);
}

async function listAssignedStaffTasks(staffId) {
  const { rows } = await needPool().query(
    `SELECT task.*, assignee.name AS staff_name, assignee.email AS staff_email,
            team.name AS team_name, owner.name AS owner_name,
            COALESCE(assignee.name, team.name) AS assignee_name,
            duration.time_seconds, running.started_at AS timer_started_at,
            dependency.id AS dependency_id, dependency.title AS dependency_title,
            dependency.status AS dependency_status
       FROM staff_tasks task
       LEFT JOIN staff_portal_accounts assignee ON assignee.id = task.staff_id
       LEFT JOIN staff_teams team ON team.id = task.team_id
       LEFT JOIN staff_portal_accounts owner ON owner.id = task.owner_staff_id
       LEFT JOIN LATERAL (
         SELECT prerequisite.id, prerequisite.title, prerequisite.status
           FROM staff_task_dependencies link
           JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = task.id
          ORDER BY prerequisite.created_at DESC
          LIMIT 1
       ) dependency ON true
       LEFT JOIN LATERAL (
         SELECT FLOOR(COALESCE(SUM(
           CASE WHEN ended_at IS NULL THEN EXTRACT(EPOCH FROM (now() - started_at))
                ELSE EXTRACT(EPOCH FROM (ended_at - started_at)) END
         ), 0))::int AS time_seconds
           FROM staff_time_entries WHERE task_id = task.id
       ) duration ON true
       LEFT JOIN LATERAL (
         SELECT started_at FROM staff_time_entries
          WHERE task_id = task.id AND staff_id = $1 AND ended_at IS NULL
          LIMIT 1
       ) running ON true
      WHERE task.staff_id = $1
         OR EXISTS (
           SELECT 1 FROM staff_team_members membership
            WHERE membership.team_id = task.team_id AND membership.staff_id = $1
         )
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
      WHERE id = $1
        AND (staff_id = $2 OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = staff_tasks.team_id AND membership.staff_id = $2
        ))
        AND ($3 = 'pending' OR NOT EXISTS (
          SELECT 1 FROM staff_task_dependencies link
          JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = staff_tasks.id AND prerequisite.status <> 'completed'
        ))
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

function mapStaffTeam(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    members: Array.isArray(row.members) ? row.members : [],
    memberCount: Number(row.member_count || 0),
    createdAt: iso(row.created_at),
  };
}

function mapStaffComment(row) {
  if (!row) return null;
  return {
    id: row.id,
    taskId: row.task_id,
    authorType: row.author_type,
    authorName: row.author_name,
    body: row.body,
    createdAt: iso(row.created_at),
  };
}

function mapStaffFile(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || '',
    category: row.category || '',
    fileName: row.file_name,
    contentType: row.content_type,
    byteSize: Number(row.byte_size),
    uploadedBy: row.uploaded_by_staff_name || row.uploaded_by || 'Staff',
    createdAt: iso(row.created_at),
  };
}

function mapStaffAnnouncement(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    teamId: row.team_id || '',
    teamName: row.team_name || '',
    published: Boolean(row.published),
    createdBy: row.created_by,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapStaffNotification(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    type: row.type,
    title: row.title,
    body: row.body,
    href: row.href,
    readAt: iso(row.read_at),
    createdAt: iso(row.created_at),
    name: row.name || '',
    email: row.email || '',
    dedupeKey: row.dedupe_key || '',
    emailAttempts: Number(row.email_attempts || 0),
  };
}

function mapStaffAuditLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    actorType: row.actor_type,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    metadata: row.metadata || {},
    createdAt: iso(row.created_at),
  };
}

function mapStaffLeaveRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name || '',
    staffEmail: row.staff_email || '',
    startDate: String(row.start_date).slice(0, 10),
    endDate: String(row.end_date).slice(0, 10),
    reason: row.reason,
    status: row.status,
    reviewer: row.reviewer || '',
    reviewNote: row.review_note || '',
    reviewedAt: iso(row.reviewed_at),
    createdAt: iso(row.created_at),
  };
}

function mapStaffCalendarEvent(row) {
  if (!row) return null;
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    details: row.details || '',
    startDate: String(row.start_date).slice(0, 10),
    endDate: String(row.end_date || row.start_date).slice(0, 10),
    allDay: row.all_day !== false,
    teamName: row.team_name || '',
    staffName: row.staff_name || '',
  };
}

async function listStaffTeams() {
  const { rows } = await needPool().query(
    `SELECT team.*,
            COUNT(membership.staff_id)::int AS member_count,
            COALESCE(
              JSON_AGG(JSON_BUILD_OBJECT(
                'id', account.id, 'name', account.name, 'email', account.email, 'status', account.status
              ) ORDER BY account.name) FILTER (WHERE account.id IS NOT NULL),
              '[]'::json
            ) AS members
       FROM staff_teams team
       LEFT JOIN staff_team_members membership ON membership.team_id = team.id
       LEFT JOIN staff_portal_accounts account ON account.id = membership.staff_id
      GROUP BY team.id
      ORDER BY LOWER(team.name), team.created_at`
  );
  return rows.map(mapStaffTeam);
}

async function saveStaffTeam({ id, name, description, memberIds }) {
  return withTransaction(async (client) => {
    const { rows: previousMembers } = await client.query(
      `SELECT account.id, account.name, account.email, account.status
         FROM staff_team_members membership
         JOIN staff_portal_accounts account ON account.id = membership.staff_id
        WHERE membership.team_id = $1`,
      [id]
    );
    const { rows: validMembers } = await client.query(
      `SELECT COUNT(*)::int AS count
         FROM staff_portal_accounts
        WHERE id = ANY($1::text[]) AND status = 'active'`,
      [memberIds]
    );
    if (Number(validMembers[0].count) !== memberIds.length) return null;
    const { rows } = await client.query(
      `INSERT INTO staff_teams (id, name, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, description = EXCLUDED.description, updated_at = now()
       RETURNING *`,
      [id, name, description]
    );
    await client.query('DELETE FROM staff_team_members WHERE team_id = $1', [id]);
    if (memberIds.length) {
      await client.query(
        `INSERT INTO staff_team_members (team_id, staff_id)
         SELECT $1, member_id FROM UNNEST($2::text[]) AS members(member_id)`,
        [id, memberIds]
      );
    }
    const { rows: currentMembers } = await client.query(
      `SELECT id, name, email, status FROM staff_portal_accounts
        WHERE id = ANY($1::text[])`,
      [memberIds]
    );
    const currentMemberIds = new Set(currentMembers.map((member) => member.id));
    const previousMemberIds = new Set(previousMembers.map((member) => member.id));
    return {
      ...mapStaffTeam(rows[0]),
      membershipChanges: {
        added: currentMembers.filter((member) => !previousMemberIds.has(member.id)),
        removed: previousMembers.filter((member) => !currentMemberIds.has(member.id)),
      },
    };
  });
}

async function deleteStaffTeam(id) {
  const { rowCount } = await needPool().query('DELETE FROM staff_teams WHERE id = $1', [id]);
  return rowCount > 0;
}

async function getStaffPortalProfile(id) {
  const { rows } = await needPool().query(
    `SELECT account.id, account.name, account.email, account.phone, account.status,
            account.role, account.skills,
            COALESCE(ARRAY_AGG(DISTINCT team.name) FILTER (WHERE team.id IS NOT NULL), '{}') AS teams
       FROM staff_portal_accounts account
       LEFT JOIN staff_team_members membership ON membership.staff_id = account.id
       LEFT JOIN staff_teams team ON team.id = membership.team_id
      WHERE account.id = $1
      GROUP BY account.id`,
    [id]
  );
  return rows[0] ? {
    id: rows[0].id,
    name: rows[0].name,
    email: rows[0].email,
    phone: rows[0].phone || '',
    status: rows[0].status,
    role: rows[0].role || 'staff',
    skills: Array.isArray(rows[0].skills) ? rows[0].skills : [],
    teams: rows[0].teams || [],
  } : null;
}

async function updateStaffPortalProfile(id, { name, phone, skills }) {
  const { rows } = await needPool().query(
    `UPDATE staff_portal_accounts
        SET name = $2, phone = $3, skills = $4::jsonb, updated_at = now()
      WHERE id = $1 AND status = 'active'
      RETURNING id, name, email, phone, status, role, skills`,
    [id, name, phone, JSON.stringify(skills || [])]
  );
  return rows[0] || null;
}

async function listStaffDirectory() {
  const { rows } = await needPool().query(
    `SELECT account.id, account.name, account.email, account.phone, account.role, account.skills,
            COALESCE(ARRAY_AGG(DISTINCT team.name) FILTER (WHERE team.id IS NOT NULL), '{}') AS teams
       FROM staff_portal_accounts account
       LEFT JOIN staff_team_members membership ON membership.staff_id = account.id
       LEFT JOIN staff_teams team ON team.id = membership.team_id
      WHERE account.status = 'active'
      GROUP BY account.id
      ORDER BY LOWER(account.name)`
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role || 'staff',
    skills: Array.isArray(row.skills) ? row.skills : [],
    teams: row.teams || [],
  }));
}

async function getStaffPortalPasswordHash(id) {
  const { rows } = await needPool().query(
    `SELECT password_hash FROM staff_portal_accounts
      WHERE id = $1 AND status = 'active'`,
    [id]
  );
  return rows[0]?.password_hash || null;
}

async function updateStaffPortalPassword(id, passwordHash) {
  const { rowCount } = await needPool().query(
    `UPDATE staff_portal_accounts
        SET password_hash = $2, updated_at = now()
      WHERE id = $1 AND status = 'active'`,
    [id, passwordHash]
  );
  return rowCount > 0;
}

async function canStaffAccessTask(staffId, taskId) {
  const { rows } = await needPool().query(
    `SELECT 1 FROM staff_tasks task
      WHERE task.id = $2
        AND (task.staff_id = $1 OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = $1
        ))
      LIMIT 1`,
    [staffId, taskId]
  );
  return Boolean(rows[0]);
}

async function listStaffTaskComments(taskId) {
  const { rows } = await needPool().query(
    `SELECT * FROM staff_task_comments WHERE task_id = $1 ORDER BY created_at ASC`,
    [taskId]
  );
  return rows.map(mapStaffComment);
}

async function addStaffTaskComment({ id, taskId, staffId, authorName, body }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_task_comments (id, task_id, author_type, author_staff_id, author_name, body)
     SELECT $1, task.id, 'staff', account.id, account.name, $4
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.id = $3 AND account.status = 'active'
      WHERE task.id = $2
        AND (task.staff_id = account.id OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = account.id
        ))
     RETURNING *`,
    [id, taskId, staffId, body]
  );
  return mapStaffComment(rows[0]);
}

async function addAdminStaffTaskComment({ id, taskId, authorName, body }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_task_comments (id, task_id, author_type, author_name, body)
     SELECT $1, task.id, 'admin', $3, $4 FROM staff_tasks task
      WHERE task.id = $2
     RETURNING *`,
    [id, taskId, authorName, body]
  );
  return mapStaffComment(rows[0]);
}

async function listStaffTaskAttachments(taskId) {
  const { rows } = await needPool().query(
    `SELECT attachment.id, attachment.task_id, attachment.file_name,
            attachment.content_type, attachment.byte_size, attachment.created_at,
            CASE WHEN uploaded_by_staff_id IS NULL THEN 'Administrator' ELSE account.name END AS uploaded_by_staff_name
       FROM staff_task_attachments attachment
       LEFT JOIN staff_portal_accounts account ON account.id = attachment.uploaded_by_staff_id
      WHERE task_id = $1 ORDER BY created_at ASC`,
    [taskId]
  );
  return rows.map(mapStaffFile);
}

async function addStaffTaskAttachment({ id, taskId, staffId, fileName, contentType, bytes }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_task_attachments
       (id, task_id, uploaded_by_staff_id, file_name, content_type, byte_size, file_bytes)
     SELECT $1, task.id, account.id, $4, $5, $6, $7
       FROM staff_tasks task
       JOIN staff_portal_accounts account ON account.id = $3 AND account.status = 'active'
      WHERE task.id = $2
        AND (task.staff_id = account.id OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = account.id
        ))
     RETURNING id, task_id, file_name, content_type, byte_size, created_at`,
    [id, taskId, staffId, fileName, contentType, bytes.length, bytes]
  );
  return mapStaffFile(rows[0]);
}

async function addAdminStaffTaskAttachment({ id, taskId, adminName, fileName, contentType, bytes }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_task_attachments
       (id, task_id, uploaded_by_admin, file_name, content_type, byte_size, file_bytes)
     SELECT $1, task.id, $3, $4, $5, $6, $7 FROM staff_tasks task
      WHERE task.id = $2
     RETURNING id, task_id, file_name, content_type, byte_size, created_at`,
    [id, taskId, adminName, fileName, contentType, bytes.length, bytes]
  );
  return mapStaffFile(rows[0]);
}

async function getStaffTaskAttachment(taskId, attachmentId, staffId = '') {
  const { rows } = await needPool().query(
    `SELECT attachment.id, attachment.file_name, attachment.content_type,
            attachment.byte_size, attachment.file_bytes
       FROM staff_task_attachments attachment
       JOIN staff_tasks task ON task.id = attachment.task_id
      WHERE attachment.task_id = $1 AND attachment.id = $2
        AND ($3 = '' OR task.staff_id = $3 OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = $3
        ))
      LIMIT 1`,
    [taskId, attachmentId, staffId]
  );
  return rows[0] || null;
}

async function startStaffTaskTimer({ id, staffId, taskId }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_time_entries (id, staff_id, task_id)
     SELECT $1, account.id, task.id
       FROM staff_portal_accounts account
       JOIN staff_tasks task ON task.id = $3 AND task.status <> 'completed'
      WHERE account.id = $2 AND account.status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM staff_task_dependencies link
          JOIN staff_tasks prerequisite ON prerequisite.id = link.depends_on_task_id
          WHERE link.task_id = task.id AND prerequisite.status <> 'completed'
        )
        AND (task.staff_id = account.id OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = account.id
        ))
     RETURNING *`,
    [id, staffId, taskId]
  );
  return rows[0] || null;
}

async function stopStaffTaskTimer({ staffId, taskId, note }) {
  const { rows } = await needPool().query(
    `UPDATE staff_time_entries SET ended_at = now(), note = $3
      WHERE staff_id = $1 AND task_id = $2 AND ended_at IS NULL
      RETURNING *`,
    [staffId, taskId, note]
  );
  return rows[0] || null;
}

async function getStaffRunningTimer(staffId) {
  const { rows } = await needPool().query(
    `SELECT id, task_id, started_at FROM staff_time_entries
      WHERE staff_id = $1 AND ended_at IS NULL LIMIT 1`,
    [staffId]
  );
  return rows[0] ? {
    id: rows[0].id,
    taskId: rows[0].task_id,
    startedAt: iso(rows[0].started_at),
  } : null;
}

async function listStaffAnnouncements(staffId = '') {
  const { rows } = await needPool().query(
    `SELECT announcement.*, team.name AS team_name
       FROM staff_announcements announcement
       LEFT JOIN staff_teams team ON team.id = announcement.team_id
      WHERE $1 = '' OR announcement.published = true
        AND (announcement.team_id IS NULL OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = announcement.team_id AND membership.staff_id = $1
        ))
      ORDER BY announcement.published DESC, announcement.created_at DESC`,
    [staffId]
  );
  return rows.map(mapStaffAnnouncement);
}

async function createStaffAnnouncement({ id, title, body, teamId, published, createdBy }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_announcements (id, title, body, team_id, published, created_by)
     SELECT $1, $2, $3, NULLIF($4, ''), $5, $6
      WHERE $4 = '' OR EXISTS (SELECT 1 FROM staff_teams WHERE id = $4)
     RETURNING *`,
    [id, title, body, teamId || '', published, createdBy]
  );
  return mapStaffAnnouncement(rows[0]);
}

async function setStaffAnnouncementPublished(id, published) {
  const { rows } = await needPool().query(
    `UPDATE staff_announcements
        SET published = $2, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [id, published]
  );
  return mapStaffAnnouncement(rows[0]);
}

async function deleteStaffAnnouncement(id) {
  const { rowCount } = await needPool().query('DELETE FROM staff_announcements WHERE id = $1', [id]);
  return rowCount > 0;
}

async function createStaffLeaveRequest({ id, staffId, startDate, endDate, reason }) {
  return withTransaction(async (client) => {
    const { rows: accountRows } = await client.query(
      `SELECT id FROM staff_portal_accounts
        WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [staffId]
    );
    if (!accountRows[0]) return null;
    const { rows: overlaps } = await client.query(
      `SELECT 1 FROM staff_leave_requests
        WHERE staff_id = $1 AND status IN ('pending', 'approved')
          AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')
        LIMIT 1`,
      [staffId, startDate, endDate]
    );
    if (overlaps[0]) return null;
    const { rows } = await client.query(
      `INSERT INTO staff_leave_requests (id, staff_id, start_date, end_date, reason)
       VALUES ($1, $2, $3::date, $4::date, $5)
       RETURNING *`,
      [id, staffId, startDate, endDate, reason]
    );
    return mapStaffLeaveRequest(rows[0]);
  });
}

async function listStaffLeaveRequests(staffId = '') {
  const { rows } = await needPool().query(
    `SELECT leave_request.*, account.name AS staff_name, account.email AS staff_email
       FROM staff_leave_requests leave_request
       JOIN staff_portal_accounts account ON account.id = leave_request.staff_id
      WHERE $1 = '' OR leave_request.staff_id = $1
      ORDER BY CASE leave_request.status WHEN 'pending' THEN 0 ELSE 1 END,
               leave_request.start_date DESC, leave_request.created_at DESC`,
    [staffId]
  );
  return rows.map(mapStaffLeaveRequest);
}

async function reviewStaffLeaveRequest(id, status, reviewer, reviewNote) {
  const { rows } = await needPool().query(
    `UPDATE staff_leave_requests
        SET status = $2, reviewer = $3, review_note = $4, reviewed_at = now()
      WHERE id = $1 AND status = 'pending'
      RETURNING *`,
    [id, status, reviewer, reviewNote]
  );
  return mapStaffLeaveRequest(rows[0]);
}

async function listStaffDocuments() {
  const { rows } = await needPool().query(
    `SELECT id, title, category, file_name, content_type, byte_size, uploaded_by, created_at
       FROM staff_documents ORDER BY created_at DESC`
  );
  return rows.map(mapStaffFile);
}

async function createStaffDocument({ id, title, category, fileName, contentType, bytes, uploadedBy }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_documents
       (id, title, category, file_name, content_type, byte_size, file_bytes, uploaded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, title, category, file_name, content_type, byte_size, uploaded_by, created_at`,
    [id, title, category, fileName, contentType, bytes.length, bytes, uploadedBy]
  );
  return mapStaffFile(rows[0]);
}

async function getStaffDocumentFile(id) {
  const { rows } = await needPool().query(
    `SELECT id, title, file_name, content_type, byte_size, file_bytes
       FROM staff_documents WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function deleteStaffDocument(id) {
  const { rowCount } = await needPool().query('DELETE FROM staff_documents WHERE id = $1', [id]);
  return rowCount > 0;
}

async function createStaffCalendarEvent({ id, title, details, startDate, endDate, allDay, teamId, createdBy }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_calendar_events
       (id, title, details, start_date, end_date, all_day, team_id, created_by)
     SELECT $1, $2, $3, $4::date, COALESCE(NULLIF($5, '')::date, $4::date), $6, NULLIF($7, ''), $8
      WHERE $7 = '' OR EXISTS (SELECT 1 FROM staff_teams WHERE id = $7)
     RETURNING *`,
    [id, title, details, startDate, endDate || '', allDay, teamId || '', createdBy]
  );
  return rows[0] || null;
}

async function deleteStaffCalendarEvent(id) {
  const { rowCount } = await needPool().query(
    'DELETE FROM staff_calendar_events WHERE id = $1',
    [id]
  );
  return rowCount > 0;
}

function mapStaffTaskTemplate(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category || 'General',
    priority: row.priority || 'normal',
    recurrence: row.recurrence || '',
    staffId: row.staff_id || '',
    teamId: row.team_id || '',
    ownerStaffId: row.owner_staff_id || '',
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    teamName: row.team_name || '',
    staffName: row.staff_name || '',
    nextRunDate: row.next_run_date ? String(row.next_run_date).slice(0, 10) : '',
    createdBy: row.created_by || '',
  };
}

function mapStaffKnowledgeArticle(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'General',
    content: row.content,
    published: Boolean(row.published),
    version: Number(row.version || 1),
    updatedBy: row.updated_by || '',
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapStaffRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name || '',
    staffEmail: row.staff_email || '',
    requestType: row.request_type,
    title: row.title,
    details: row.details,
    amount: row.amount == null ? null : Number(row.amount),
    currency: row.currency || 'GHS',
    status: row.status,
    reviewerNote: row.reviewer_note || '',
    reviewedBy: row.reviewed_by || '',
    reviewedAt: iso(row.reviewed_at),
    createdAt: iso(row.created_at),
  };
}

function mapStaffGoal(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    staffName: row.staff_name || '',
    title: row.title,
    details: row.details || '',
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    status: row.status,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    checkins: row.checkins || [],
  };
}

function mapStaffPoll(row) {
  if (!row) return null;
  return {
    id: row.id,
    question: row.question,
    options: row.options || [],
    active: Boolean(row.active),
    status: row.active ? 'open' : 'closed',
    votedOption: row.voted_option == null ? null : Number(row.voted_option),
    results: row.results || [],
    createdAt: iso(row.created_at),
  };
}

function mapStaffFeedback(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffName: row.anonymous ? 'Anonymous' : (row.staff_name || 'Former staff member'),
    recipientName: row.recipient_name || '',
    feedbackType: row.feedback_type,
    message: row.message,
    anonymous: Boolean(row.anonymous),
    createdAt: iso(row.created_at),
  };
}

async function listStaffCalendarItems(staffId = '') {
  const { rows } = await needPool().query(
    `SELECT 'event' AS kind, event.id, event.title, event.details, event.start_date,
            event.end_date, event.all_day, team.name AS team_name, '' AS staff_name
       FROM staff_calendar_events event
       LEFT JOIN staff_teams team ON team.id = event.team_id
      WHERE $1 = '' OR event.team_id IS NULL OR EXISTS (
        SELECT 1 FROM staff_team_members membership
         WHERE membership.team_id = event.team_id AND membership.staff_id = $1
      )
     UNION ALL
     SELECT 'task' AS kind, task.id, task.title, task.description AS details,
            task.due_date AS start_date, task.due_date AS end_date, true AS all_day,
            team.name AS team_name, COALESCE(assignee.name, team.name) AS staff_name
       FROM staff_tasks task
       LEFT JOIN staff_portal_accounts assignee ON assignee.id = task.staff_id
       LEFT JOIN staff_teams team ON team.id = task.team_id
      WHERE task.due_date IS NOT NULL AND task.status <> 'completed'
        AND ($1 = '' OR task.staff_id = $1 OR EXISTS (
          SELECT 1 FROM staff_team_members membership
           WHERE membership.team_id = task.team_id AND membership.staff_id = $1
        ))
     UNION ALL
     SELECT 'leave' AS kind, leave_request.id,
            account.name || ' — Leave' AS title, '' AS details,
            leave_request.start_date, leave_request.end_date, true AS all_day,
            '' AS team_name, account.name AS staff_name
       FROM staff_leave_requests leave_request
       JOIN staff_portal_accounts account ON account.id = leave_request.staff_id
      WHERE leave_request.status = 'approved'
     ORDER BY start_date, title`,
    [staffId]
  );
  return rows.map(mapStaffCalendarEvent);
}

async function listStaffKnowledgeArticles(includeDrafts = false) {
  const { rows } = await needPool().query(
    `SELECT * FROM staff_knowledge_articles
      WHERE $1 OR published
      ORDER BY LOWER(category), LOWER(title)`,
    [includeDrafts]
  );
  return rows.map(mapStaffKnowledgeArticle);
}

async function saveStaffKnowledgeArticle({ id, title, category, content, published, updatedBy }) {
  return withTransaction(async (client) => {
    const { rows: previousRows } = await client.query(
      'SELECT * FROM staff_knowledge_articles WHERE id = $1 FOR UPDATE',
      [id]
    );
    const previous = previousRows[0];
    if (previous) {
      await client.query(
        `INSERT INTO staff_knowledge_revisions (id, article_id, version, title, category, content, edited_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newId('staff-knowledge-revision'), id, previous.version, previous.title, previous.category, previous.content, updatedBy]
      );
    }
    const { rows } = await client.query(
      `INSERT INTO staff_knowledge_articles (id, title, category, content, published, updated_by, version)
       VALUES ($1, $2, $3, $4, $5, $6, 1)
       ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category,
         content = EXCLUDED.content, published = EXCLUDED.published,
         updated_by = EXCLUDED.updated_by, version = staff_knowledge_articles.version + 1,
         updated_at = now()
       RETURNING *`,
      [id, title, category, content, published, updatedBy]
    );
    return mapStaffKnowledgeArticle(rows[0]);
  });
}

async function deleteStaffKnowledgeArticle(id) {
  const { rowCount } = await needPool().query('DELETE FROM staff_knowledge_articles WHERE id = $1', [id]);
  return rowCount > 0;
}

async function listStaffKnowledgeRevisions(articleId) {
  const { rows } = await needPool().query(
    `SELECT version, title, category, content, edited_by, created_at
       FROM staff_knowledge_revisions
      WHERE article_id = $1 ORDER BY version DESC`,
    [articleId]
  );
  return rows.map((row) => ({
    version: Number(row.version), title: row.title, category: row.category,
    content: row.content, editedBy: row.edited_by, createdAt: iso(row.created_at),
  }));
}

async function createStaffRequest({ id, staffId, requestType, title, details, amount, currency }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_requests (id, staff_id, request_type, title, details, amount, currency)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [id, staffId, requestType, title, details, amount, currency]
  );
  return mapStaffRequest(rows[0]);
}

async function listStaffRequests(staffId = '') {
  const { rows } = await needPool().query(
    `SELECT request.*, account.name AS staff_name, account.email AS staff_email
       FROM staff_requests request
       JOIN staff_portal_accounts account ON account.id = request.staff_id
      WHERE $1 = '' OR request.staff_id = $1
      ORDER BY CASE request.status WHEN 'pending' THEN 0 ELSE 1 END, request.created_at DESC`,
    [staffId]
  );
  return rows.map(mapStaffRequest);
}

async function reviewStaffRequest(id, status, reviewer, note) {
  const { rows } = await needPool().query(
    `UPDATE staff_requests SET status = $2, reviewed_by = $3, reviewer_note = $4, reviewed_at = now()
      WHERE id = $1 AND status = 'pending' RETURNING *`,
    [id, status, reviewer, note]
  );
  return mapStaffRequest(rows[0]);
}

async function createStaffGoal({ id, staffId, title, details, dueDate }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_goals (id, staff_id, title, details, due_date)
     VALUES ($1, $2, $3, $4, NULLIF($5, '')::date) RETURNING *`,
    [id, staffId, title, details, dueDate || '']
  );
  return mapStaffGoal(rows[0]);
}

async function listStaffGoals(staffId = '', teamIds = []) {
  const { rows } = await needPool().query(
    `SELECT goal.*, account.name AS staff_name,
            COALESCE(JSON_AGG(JSON_BUILD_OBJECT(
              'id', checkin.id, 'note', checkin.note, 'progress', checkin.progress, 'createdAt', checkin.created_at
            ) ORDER BY checkin.created_at DESC) FILTER (WHERE checkin.id IS NOT NULL), '[]'::json) AS checkins
       FROM staff_goals goal
       JOIN staff_portal_accounts account ON account.id = goal.staff_id
       LEFT JOIN staff_goal_checkins checkin ON checkin.goal_id = goal.id
      WHERE ($1 = '' OR goal.staff_id = $1 OR EXISTS (
        SELECT 1 FROM staff_team_members membership
         WHERE membership.staff_id = goal.staff_id AND membership.team_id = ANY($2::text[])
      ))
      GROUP BY goal.id, account.name
      ORDER BY CASE goal.status WHEN 'active' THEN 0 ELSE 1 END, goal.due_date NULLS LAST, goal.created_at DESC`,
    [staffId, teamIds]
  );
  return rows.map(mapStaffGoal);
}

async function createStaffGoalCheckin({ id, goalId, staffId, note, progress }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_goal_checkins (id, goal_id, staff_id, note, progress)
     SELECT $1, goal.id, goal.staff_id, $4, $5
       FROM staff_goals goal
      WHERE goal.id = $2 AND goal.staff_id = $3
     RETURNING *`,
    [id, goalId, staffId, note, progress]
  );
  return rows[0] || null;
}

async function updateStaffGoalStatus(id, staffId, status) {
  const { rows } = await needPool().query(
    `UPDATE staff_goals SET status = $3, updated_at = now()
      WHERE id = $1 AND staff_id = $2 RETURNING *`,
    [id, staffId, status]
  );
  return mapStaffGoal(rows[0]);
}

async function createStaffPoll({ id, question, options, createdBy }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_polls (id, question, options, created_by)
     VALUES ($1, $2, $3::jsonb, $4) RETURNING *`,
    [id, question, JSON.stringify(options), createdBy]
  );
  return mapStaffPoll(rows[0]);
}

async function listStaffPolls(staffId = '') {
  const { rows } = await needPool().query(
    `SELECT poll.*,
            vote.option_index AS voted_option,
            COALESCE(results.counts, '[]'::json) AS results
       FROM staff_polls poll
       LEFT JOIN staff_poll_votes vote ON vote.poll_id = poll.id AND vote.staff_id = $1
       LEFT JOIN LATERAL (
         SELECT JSON_AGG(COALESCE(counts.vote_count, 0) ORDER BY answer.ordinality) AS counts
           FROM JSONB_ARRAY_ELEMENTS(poll.options) WITH ORDINALITY AS answer(value, ordinality)
           LEFT JOIN (
             SELECT option_index, COUNT(*)::int AS vote_count
               FROM staff_poll_votes WHERE poll_id = poll.id GROUP BY option_index
           ) counts ON counts.option_index = answer.ordinality - 1
       ) results ON true
      WHERE $1 = '' OR poll.active
      ORDER BY poll.created_at DESC`,
    [staffId]
  );
  return rows.map(mapStaffPoll);
}

async function voteStaffPoll(pollId, staffId, optionIndex) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_poll_votes (poll_id, staff_id, option_index)
     SELECT poll.id, account.id, $3
       FROM staff_polls poll
       JOIN staff_portal_accounts account ON account.id = $2 AND account.status = 'active'
      WHERE poll.id = $1 AND poll.active
        AND $3 >= 0 AND $3 < jsonb_array_length(poll.options)
     ON CONFLICT (poll_id, staff_id) DO NOTHING
     RETURNING poll_id`,
    [pollId, staffId, optionIndex]
  );
  return Boolean(rows[0]);
}

async function closeStaffPoll(id) {
  const { rowCount } = await needPool().query('UPDATE staff_polls SET active = false WHERE id = $1 AND active', [id]);
  return rowCount > 0;
}

async function createStaffFeedback({ id, staffId, feedbackType, recipientId, message, anonymous }) {
  const { rows } = await needPool().query(
    `INSERT INTO staff_feedback (id, staff_id, feedback_type, recipient_id, message, anonymous)
     VALUES ($1, $2, $3, NULLIF($4, ''), $5, $6) RETURNING *`,
    [id, staffId, feedbackType, recipientId || '', message, anonymous]
  );
  return mapStaffFeedback(rows[0]);
}

async function listStaffFeedback(feedbackType = '') {
  const { rows } = await needPool().query(
    `SELECT feedback.*, author.name AS staff_name, recipient.name AS recipient_name
       FROM staff_feedback feedback
       LEFT JOIN staff_portal_accounts author ON author.id = feedback.staff_id
       LEFT JOIN staff_portal_accounts recipient ON recipient.id = feedback.recipient_id
      WHERE $1 = '' OR feedback.feedback_type = $1
      ORDER BY feedback.created_at DESC LIMIT 300`,
    [feedbackType]
  );
  return rows.map(mapStaffFeedback);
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

async function scheduleApplicantInterview({ id, applicationId, scheduledAt, interviewer, location, notes }) {
  const { rows } = await needPool().query(
    `INSERT INTO applicant_interviews (id,application_id,scheduled_at,interviewer,location,notes)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, applicationId, scheduledAt, interviewer, location, notes]
  );
  const row = rows[0];
  return row ? {
    id: row.id,
    applicationId: row.application_id,
    scheduledAt: iso(row.scheduled_at),
    interviewer: row.interviewer,
    location: row.location,
    notes: row.notes,
    status: row.status,
  } : null;
}

async function listApplicantInterviewReminders(windowStart, windowEnd) {
  const { rows } = await needPool().query(
    `SELECT interview.id, interview.scheduled_at, interview.interviewer, interview.location, interview.notes,
            application.id AS application_id, application.name, application.email, posting.title AS posting_title
       FROM applicant_interviews interview
       JOIN career_applications application ON application.id=interview.application_id
       JOIN career_postings posting ON posting.id=application.posting_id
      WHERE interview.reminder_sent_at IS NULL
        AND interview.scheduled_at >= $1::timestamptz
        AND interview.scheduled_at < $2::timestamptz
      ORDER BY interview.scheduled_at`,
    [windowStart, windowEnd]
  );
  return rows.map((row) => ({
    id: row.id,
    scheduledAt: iso(row.scheduled_at),
    interviewer: row.interviewer,
    location: row.location,
    notes: row.notes,
    applicationId: row.application_id,
    name: row.name,
    email: row.email,
    postingTitle: row.posting_title,
  }));
}

async function markApplicantInterviewReminderSent(id) {
  await needPool().query(
    'UPDATE applicant_interviews SET reminder_sent_at=now() WHERE id=$1',
    [id]
  );
}

async function saveApplicantScorecard({ id, applicationId, recruiterId, overallScore, communicationScore, technicalScore, cultureScore, recommendation, feedback }) {
  const { rows } = await needPool().query(
    `INSERT INTO applicant_scorecards
       (id,application_id,recruiter_id,overall_score,communication_score,technical_score,culture_score,recommendation,feedback)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (application_id,recruiter_id) DO UPDATE SET
       overall_score=EXCLUDED.overall_score,
       communication_score=EXCLUDED.communication_score,
       technical_score=EXCLUDED.technical_score,
       culture_score=EXCLUDED.culture_score,
       recommendation=EXCLUDED.recommendation,
       feedback=EXCLUDED.feedback,
       created_at=now()
     RETURNING *`,
    [id, applicationId, recruiterId, overallScore, communicationScore, technicalScore, cultureScore, recommendation, feedback]
  );
  return rows[0];
}

async function listApplicantScorecards(recruiterId, applicationId = '') {
  const { rows } = await needPool().query(
    `SELECT scorecard.*, recruiter.name AS recruiter_name
       FROM applicant_scorecards scorecard
       JOIN recruiter_portal_accounts recruiter ON recruiter.id=scorecard.recruiter_id
      WHERE scorecard.recruiter_id=$1 AND ($2='' OR scorecard.application_id=$2)
      ORDER BY scorecard.created_at DESC`,
    [recruiterId, applicationId]
  );
  return rows.map((row) => ({
    id: row.id, applicationId: row.application_id, recruiterName: row.recruiter_name,
    overallScore: row.overall_score, communicationScore: row.communication_score,
    technicalScore: row.technical_score, cultureScore: row.culture_score,
    recommendation: row.recommendation, feedback: row.feedback,
  }));
}

async function listRecruiterTasks(recruiterId) {
  const { rows } = await needPool().query(
    `SELECT task.*, application.name AS applicant_name
       FROM recruiter_tasks task
       LEFT JOIN career_applications application ON application.id=task.application_id
      WHERE task.recruiter_id=$1
      ORDER BY task.completed_at NULLS FIRST, task.due_at NULLS LAST, task.created_at DESC`,
    [recruiterId]
  );
  return rows.map((row) => ({
    id: row.id, applicationId: row.application_id || '', applicantName: row.applicant_name || '',
    title: row.title, description: row.description,
    dueAt: row.due_at ? iso(row.due_at) : '', completedAt: row.completed_at ? iso(row.completed_at) : '',
  }));
}

async function createRecruiterTask({ id, recruiterId, applicationId, title, description, dueAt }) {
  const { rows } = await needPool().query(
    `INSERT INTO recruiter_tasks (id,recruiter_id,application_id,title,description,due_at)
     VALUES ($1,$2,NULLIF($3,''),$4,$5,NULLIF($6,'')::timestamptz) RETURNING *`,
    [id, recruiterId, applicationId || '', title, description, dueAt || '']
  );
  return rows[0];
}

async function completeRecruiterTask(recruiterId, taskId) {
  const { rows } = await needPool().query(
    `UPDATE recruiter_tasks SET completed_at=COALESCE(completed_at,now())
      WHERE id=$2 AND recruiter_id=$1 RETURNING id`,
    [recruiterId, taskId]
  );
  return Boolean(rows[0]);
}

async function listApplicantInterviews(applicationId = '') {
  const { rows } = await needPool().query(
    `SELECT * FROM applicant_interviews
      WHERE $1='' OR application_id=$1 ORDER BY scheduled_at`,
    [applicationId]
  );
  return rows.map((row) => ({
    id: row.id, applicationId: row.application_id, scheduledAt: iso(row.scheduled_at),
    interviewer: row.interviewer, location: row.location, notes: row.notes, status: row.status,
  }));
}

async function addApplicantNote({ id, applicationId, author, note }) {
  const { rows } = await needPool().query(
    `INSERT INTO applicant_notes (id,application_id,author,note) VALUES ($1,$2,$3,$4) RETURNING *`,
    [id, applicationId, author, note]
  );
  return rows[0];
}

async function listApplicantNotes(applicationId) {
  const { rows } = await needPool().query(
    'SELECT * FROM applicant_notes WHERE application_id=$1 ORDER BY created_at DESC',
    [applicationId]
  );
  return rows.map((row) => ({ id: row.id, author: row.author, note: row.note, createdAt: iso(row.created_at) }));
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

async function getCareerApplicationContact(id) {
  const { rows } = await needPool().query(
    'SELECT id,name,email FROM career_applications WHERE id=$1',
    [id]
  );
  return rows[0] || null;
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
  getCareerApplicationContact,
  deleteCareerApplication, purgeExpiredCareerApplications,
  scheduleApplicantInterview, listApplicantInterviews, addApplicantNote, listApplicantNotes,
  listApplicantInterviewReminders, markApplicantInterviewReminderSent,
  saveApplicantScorecard, listApplicantScorecards, listRecruiterTasks,
  createRecruiterTask, completeRecruiterTask,
  getTeamMembers, getTeamMember, createTeamMember, updateTeamMember, deleteTeamMember, setTeamMemberStatus,
  saveImage, saveImageRef, getImage,
  getSettings, getSetting, setSetting, upsertSettings,
  listStaffPortalAccounts, getStaffPortalAccount, getStaffPortalAuthByEmail,
  createStaffPortalInvitation, rotateStaffPortalInvitation, acceptStaffPortalInvitation,
  setStaffPortalAccountStatus, setStaffPortalAccountRole, getStaffLeadTeamIds,
  listInternAccounts, getInternAccount, getInternAuthByEmail, createInternInvitation,
  acceptInternInvitation, setInternAccountStatus, listInternTasks, createInternTask,
  updateInternTaskStatus, listInternAnnouncements,
  listInternLearningPlans, createInternLearningPlan, addInternMilestone,
  listInternCheckins, createInternCheckin, createInternCompletionReport,
  listRecruiterAccounts, getRecruiterAccount, getRecruiterAuthByEmail,
  createRecruiterInvitation, acceptRecruiterInvitation, setRecruiterAccountStatus,
  assignCareerApplicationsToRecruiter, listRecruiterAssignedApplications,
  recruiterCanAccessApplication, getRecruiterApplication,
  getRecruiterApplicationResume, updateRecruiterApplicationStatus,
  createPortalPasswordReset, resetPortalPassword,
  recordBroadcast, listBroadcastMessages, saveBroadcastTemplate, listBroadcastTemplates,
  setCommunicationPreference,
  recordPortalActivity, listPortalActivity, addPortalComment, listPortalComments,
  createPortalNotification, listPortalNotifications,
  getManagementReports,
  savePortalPermissions, listPortalRoles, recordPortalSession, revokePortalSessions,
  saveAutomationRule, listAutomationRules, scheduleAnnouncement,
  listStaffTasks, getStaffPortalOverview, listStaffWorkload, createStaffTask,
  createStaffTaskTemplate, listStaffTaskTemplates, deleteStaffTaskTemplate,
  createTaskFromStaffTemplate, generateRecurringStaffTasks, updateStaffTaskStatus,
  updateTeamLeadStaffTaskStatus, getStaffTeamTask,
  getStaffNotificationRecipients, listStaffTaskReminderCandidates,
  listStaffWeeklyTaskSummaries, createStaffNotifications, listStaffNotifications,
  markStaffNotificationRead, claimPendingStaffNotificationEmails, claimStaffNotificationEmailsByIds,
  setStaffNotificationEmailResult, recordStaffAuditLog, listStaffAuditLogs,
  listAssignedStaffTasks, updateAssignedStaffTaskStatus,
  reserveStaffPortalLoginAttempts, clearStaffPortalLoginAttempts,
  listStaffTeams, saveStaffTeam, deleteStaffTeam, getStaffPortalProfile,
  updateStaffPortalProfile, listStaffDirectory, getStaffPortalPasswordHash, updateStaffPortalPassword,
  canStaffAccessTask, getStaffTaskAssignees, listStaffTaskComments,
  addStaffTaskComment, addAdminStaffTaskComment, listStaffTaskAttachments,
  addStaffTaskAttachment, addAdminStaffTaskAttachment, getStaffTaskAttachment,
  startStaffTaskTimer, stopStaffTaskTimer, getStaffRunningTimer,
  listStaffAnnouncements, createStaffAnnouncement, setStaffAnnouncementPublished,
  deleteStaffAnnouncement, createStaffLeaveRequest, listStaffLeaveRequests,
  reviewStaffLeaveRequest, listStaffDocuments, createStaffDocument,
  getStaffDocumentFile, deleteStaffDocument, createStaffCalendarEvent,
  deleteStaffCalendarEvent, listStaffCalendarItems,
  listStaffKnowledgeArticles, saveStaffKnowledgeArticle, deleteStaffKnowledgeArticle,
  listStaffKnowledgeRevisions, createStaffRequest, listStaffRequests, reviewStaffRequest,
  createStaffGoal, listStaffGoals, createStaffGoalCheckin, updateStaffGoalStatus,
  createStaffPoll, listStaffPolls, voteStaffPoll, closeStaffPoll,
  createStaffFeedback, listStaffFeedback,
  getAdmin, updateAdminPassword,
};
