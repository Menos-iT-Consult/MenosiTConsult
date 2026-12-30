# Menos iT Consult — Website

Official website for **Menos iT Consult**, an IT consulting company based in Accra, Greater Accra Region, Ghana. Built with **Next.js (React)** for the frontend + API route handlers, backed by shared Node.js data/mail/storage modules, and a React admin dashboard.

---

## Project Structure

```
Menos-iT-Consult/
├── app/                          # Next.js App Router
│   ├── layout.jsx                # Root layout (html/body, fonts, metadata)
│   ├── globals.css               # Imports all site styles from app/styles/
│   ├── styles/                   # Site CSS (base, home, about, services, …)
│   ├── not-found.jsx             # 404 page
│   ├── middleware.ts             # /admin auth gate (signed-cookie check)
│   ├── (site)/                   # Public site (route group with site chrome)
│   │   ├── layout.jsx            # Nav, footer, WhatsApp bubble, cookie banner, effects
│   │   ├── template.jsx          # <main class="page-transition"> wrapper
│   │   ├── page.jsx              # Home
│   │   ├── about/ services/ portfolio/ testimonials/ contact/
│   │   ├── blog/                 # Blog list + blog/[slug] article page
│   │   └── privacy/ terms/ cookies/
│   ├── components/               # Shared React components (Nav, Footer, Reveal, Stat, …)
│   ├── admin/                    # Admin dashboard (React SPA, standalone layout)
│   │   ├── login/                # /admin/login
│   │   ├── views/                # Dashboard, Blogs, Messages, Newsletter, …
│   │   └── admin.css
│   └── api/                      # REST API (Next.js Route Handlers)
│       ├── auth/                 # login, logout, me, password
│       ├── blogs/                # public list + slug + CRUD + publish/unpublish
│       ├── messages/ contact/ newsletter/ content/ images/
│       ├── manage/               # admin CRUD (testimonials, projects, settings, uploads)
│       └── health/
├── lib/                          # Shared JS helpers (auth, blog-format, use-settings, …)
├── public/assets/                # Static images / icons (served by Next.js)
├── package.json                  # Root deps + scripts (dev/build/start)
├── vercel.json                   # Vercel config (Next.js framework)
└── backend/                      # Shared backend modules (reused by app/api route handlers)
    ├── server.js                 # Standalone Express API server (self-host / PM2 only)
    ├── db.js                     # PostgreSQL data-access layer (self-bootstrapping)
    ├── mailer.js                 # Nodemailer (Gmail SMTP)
    ├── r2.js                     # Cloudflare R2 image uploads
    ├── migrate.js                # Seed PostgreSQL from data/*.json
    ├── routes/                   # Original Express routers (reference; mirrored in app/api)
    └── data/                     # Seed data / flat-file fallbacks
```

---

## Getting Started (local)

```bash
npm install
npm run dev
```

The full site — public pages, admin dashboard **and** the API (Next.js route
handlers) — runs at **http://localhost:3000**.

> A PostgreSQL database (`POSTGRES_URL`) is required for data-backed features
> (blog, messages, newsletter, content, images). Without it the site still
> renders with built-in static content and the contact form falls back to
> flat-file storage, mirroring production behaviour.

Optional: run the legacy standalone API server (Express) for self-hosting:

```bash
cd backend && npm install
node server.js    # API only, on PORT (default 3000)
```

### Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `POSTGRES_URL` | for data features | PostgreSQL connection string (tables + seed data are created automatically on first request) |
| `ACADEMY_DATABASE_URL` | for Academy features | Separate PostgreSQL database connection for all Academy tables/settings; never falls back to `POSTGRES_URL` |
| `SESSION_SECRET` | yes | Signs the admin auth cookie |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | for main-site email | Nodemailer / Gmail SMTP credentials for contact and newsletter mail |
| `SMTP_FROM` | optional | Visible From address for main-site email; defaults to `support@menositconsult.com` |
| `ACADEMY_SMTP_HOST` / `ACADEMY_SMTP_PORT` / `ACADEMY_SMTP_USER` / `ACADEMY_SMTP_PASS` | for Academy email | Independent Nodemailer transport for Academy contact messages and instructor invitations; does not fall back to main-site SMTP |
| `ACADEMY_SMTP_FROM` | optional | Visible From address for Academy email; defaults to `academy@menositconsult.com` |
| `ACADEMY_MNOTIFY_API_KEY` | for Academy SMS | Private API key for the Academy's mNotify SMS integration |
| `ACADEMY_MNOTIFY_SENDER` | for Academy SMS | mNotify-approved sender ID, up to 11 characters |
| `ACADEMY_MOOLRE_ENV` | optional | Moolre environment: `sandbox` (default) or `live` |
| `ACADEMY_MOOLRE_API_USER` / `ACADEMY_MOOLRE_API_PUBKEY` | for Academy fee payments | Moolre API credentials; keep server-side only |
| `ACADEMY_MOOLRE_ACCOUNT_NUMBER` | for Academy fee payments | Destination Moolre wallet account number |
| `ACADEMY_MOOLRE_WALLET_SECRET` | for Academy fee payments | Moolre wallet callback-signing secret; keep server-side only |
| `SITE_URL` | optional | Main website base URL used in main-site emails; defaults to `https://menositconsult.com` |
| `ACADEMY_SITE_URL` | optional | Academy base URL used in Academy application, admission, instructor invitation, and certificate verification links; defaults to `https://academy.menositconsult.com` |
| `STAFF_SITE_URL` | optional | Staff portal base URL for staff invitation and task emails; defaults to `https://staff.menositconsult.com` in production |
| `GOOGLE_SITE_VERIFICATION` | optional | Google Search Console HTML verification token for `menositconsult.com`; omit when using DNS verification |
| `ACADEMY_GOOGLE_SITE_VERIFICATION` | optional | Google Search Console HTML verification token for `academy.menositconsult.com`; omit when using DNS verification |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | for main-site media | Main-site Cloudflare R2 credentials and bucket |
| `ACADEMY_R2_BUCKET` | optional | Separate Academy R2 bucket; must differ from `R2_BUCKET` and does not fall back to it |
| `ACADEMY_R2_PUBLIC_BASE` | optional | Public base URL for Academy media in its separate bucket |
| `ACADEMY_CERTIFICATE_R2_BUCKET` | for Academy certificates, course files, and student photos | Dedicated private R2 bucket for certificate PDFs, instructor-uploaded course materials, and student passport photos; must differ from both media buckets and must not have public access enabled |
| `RECIPIENT_EMAIL` | for email | Where contact-form enquiries are delivered |
| `ADMIN_PASSWORD` | before first main-site boot | Required to seed the `admin` table; use at least 12 characters |
| `ACADEMY_ADMIN_EMAIL` / `ACADEMY_ADMIN_PASSWORD` | before first Academy request | First Academy administrator credentials; password must be at least 12 characters when no staff account or staff seed record exists |
| `ACADEMY_CONTACT_NOTIFICATION_EMAIL` | optional | Email alert recipient for public Academy contact-form messages; defaults to `ACADEMY_ADMIN_EMAIL`, then the public Academy contact email |

The application does not create administrator accounts with built-in default
passwords. Configure unique passwords before first boot; the known legacy
defaults are rejected at administrator sign-in. If an existing deployment was
initialized with a legacy default, reset that account's password immediately.

> **Gmail App Password:** Google Account → Security → 2-Step Verification → App passwords
>
> Local Next.js development and builds load `backend/.env` through
> `next.config.mjs`, without overriding environment variables already supplied
> by the host. The legacy Express server also loads that file. Production
> deployments should set credentials in the hosting provider's environment;
> the ignored local `backend/.env` file is not deployed. The Academy schema and
> starter data are created automatically on the first Academy request, or can
> be prepared with `node backend/migrate-academy.js`.
> Vercel runs career-application retention cleanup and staff notification delivery
> daily; configure `CRON_SECRET` for both scheduled jobs. The staff job sends due
> task reminders, retries notification emails, and sends weekly summaries on Mondays.
>
> The default visible senders are `support@menositconsult.com` for main-site
> email and `academy@menositconsult.com` for Academy email. Set `SMTP_FROM` and
> `ACADEMY_SMTP_FROM` to those values in the Next.js environment (including the
> production deployment environment). The addresses must also be authorized
> send-as addresses for the configured SMTP account.
>
> To improve Gmail delivery, authenticate every sending provider for the
> domain: merge all outbound providers into the existing single SPF record,
> publish and enable the provider's DKIM record, and add a DMARC record (start
> with `p=none` while monitoring reports). Cloudflare Email Routing handles
> incoming mail and does not authorize outbound SMTP. SPF, DKIM, and DMARC
> improve authentication but cannot guarantee inbox placement; sender
> reputation, recipient consent, and message quality also matter.
> The Academy database starts fresh; existing Academy records in the main
> database are left untouched and are not copied.

Academy fee payments use a direct Moolre Mobile Money prompt (MTN, Telecel
Cash, or AT Money); students approve the prompt on their saved Ghanaian number.
The Academy admin Payments page can issue a tuition or additional-fee invoice
manually, or issue missing tuition invoices for the current session. Automatic
tuition invoices use the configured per-semester fee after scholarship
discounts, are created once per student/session as students enroll, and are due
30 days after issue. An unpaid invoice becomes overdue on its due date; fees
without an issued invoice cannot be paid through the student portal.
Configure the Moolre wallet callback URL as
`https://academy.menositconsult.com/api/academy/payments/moolre/callback` (or
the corresponding URL for your `ACADEMY_SITE_URL`). The endpoint verifies
Moolre's signed raw callback and records a payment only after a successful
confirmation. Start with `ACADEMY_MOOLRE_ENV=sandbox`; use `live` only with
production API credentials. Do not expose Moolre credentials to browser code
or commit their values. New manual reference submissions are disabled;
historical submissions remain available for administrator review. Enable API
access on the wallet and configure its callback URL in Moolre. See the
[Moolre payment API](https://docs.moolre.com/api/payments/initiate) and
[callback signature guide](https://docs.moolre.com/guides/webhooks-and-callbacks).

After deploying, verify both site properties in Google Search Console (DNS
verification is preferred when available) and submit
`https://menositconsult.com/sitemap.xml` and
`https://academy.menositconsult.com/sitemap.xml`. The optional verification
environment variables above support HTML-tag verification. The site currently
does not install an analytics provider; add one only with the required consent
and an updated privacy/cookie policy.

## MITA Academy portals

Academy administrators sign in at `/academy/admin/login` and manage instructors
at `/academy/admin/instructors` and review student applications at
`/academy/admin/admissions`. Approving an application activates the student
account, issues a Student ID, and sends that ID and its temporary password to
the applicant by mNotify SMS. The student must change the password at first
sign-in. Failed SMS deliveries are recorded and can be retried from the
admissions page without approving the student again.
Student, staff, and main-administrator sign-ins lock an account after five
failed attempts and limit each client IP to 30 attempts in a 15-minute window.
A successful sign-in clears the account and IP counters. Lockout state is stored
in the Academy database so limits apply across app instances.
Academy announcements are published to the student portal and emailed without
sending SMS. Separate Newsletters and SMS pages in the Academy admin portal
send campaigns to active students; SMS can target all active students or one
session. Each send requires confirmation and individual delivery results are
recorded in the Academy notification log. Newsletter campaigns use Academy
SMTP, while SMS campaigns use the Academy mNotify configuration.
Course enrollment, password changes, assignment and grade updates, exam
schedules, timetable changes, and assignment reminders send email only. Academy
transactional notification emails use a branded HTML template with a plain-text
alternative; other student event notifications continue to use their configured
email/SMS channels.
Administrators add and publish programs, set each program's tuition per
semester in GHS, and create fixed-amount or percentage scholarship programs at
`/academy/admin/programs`. Scholarships are assigned by an administrator on
each student's details page; one award applies at a time, and discounts are
capped at the semester fee. Student registration details and recorded consent
are available from the student directory.

Set `ACADEMY_MNOTIFY_API_KEY` and an mNotify-approved
`ACADEMY_MNOTIFY_SENDER` before approving applications; missing SMS settings
block approval. The sender ID must be 11 characters or fewer. Admission SMS
uses mNotify's Quick SMS endpoint for Ghana numbers; international recipients
require an approved mNotify international template and are not currently sent
through this flow. See the [mNotify/BMS API documentation](https://developer.bms.africa/).

Admins can also create courses, issue instructor accounts, create academic
sessions, assign courses, and deactivate or reactivate active instructors.

An issued instructor account starts pending. The Academy sends a single-use
setup link by email and SMS; it expires after seven days, and setting a
password activates the account. Instructor invitations require a Ghana mobile
number, Academy SMTP settings, and Academy mNotify settings. If either channel
fails, the pending account remains in place and an administrator can resend
the invitation (which replaces the previous link). The main-site `SMTP_*`
settings are not used for Academy mail. Instructors
sign in at `/instructor/login` and can access only courses assigned to their
account. Their course workspaces include student rosters, assignments and
submission review, gradebooks, attendance, lesson planning, and a Lessons &
content area for adding HTTPS resources and private PDF, TXT, DOCX, PPTX, and
XLSX files (up to 4 MB each). Uploaded course files are served only to students
enrolled in the matching course session and the assigned instructor. Student
lesson progress is tracked in the course portal.

Cloudflare Email Routing can forward replies sent to
`academy@menositconsult.com`, but it does not send outbound mail. The Academy's
SMTP provider must authorize this From address (and the domain's SPF/DKIM
records must match that provider) for invitation messages to be delivered
reliably. Set `ACADEMY_SMTP_FROM` in the deployment environment if a different
verified Academy address should be used.

Main-site email uses the separately authenticated `SMTP_*` transport and
displays `support@menositconsult.com` as its From address by default
(`SMTP_FROM` can override it). As with Academy mail, the outbound SMTP provider
must authorize this address; Cloudflare Email Routing alone only forwards
incoming replies.

Main-site image uploads target `R2_BUCKET`; Academy media storage targets
`ACADEMY_R2_BUCKET`, rejects using the same bucket name, and never falls back
to the main bucket. The storage adapter shares the R2 account credentials, so
the R2 token must have access to both media buckets. Academy issued certificate
PDFs, private course files, and student passport photos use
the separate `ACADEMY_CERTIFICATE_R2_BUCKET`; keep it private and grant the
shared R2 credentials access to it.
Instructor file uploads use a 10-minute presigned PUT directly to this private
bucket so 10 MB files do not pass through Vercel's request-body limit. Configure
bucket CORS to allow `PUT` from the Academy site's origin (and
`http://localhost:3000` for local testing) with the `Content-Type` header. The
server verifies each staged file's size, declared type, extension, and signature
before moving it into permanent private storage. Add a lifecycle rule to expire
objects under `academy/private/course-content-staging/` so abandoned uploads
are removed.
Academy certificates are generated from the bundled
`public/assets/academy/academy-certificate.pdf` design. The student's name,
program, issue date, and passed courses are added automatically; a QR code
opens a public verification page. Certificate numbers remain internal and are
not printed. Verification stores only a hash of the QR token in the Academy
database. Previously issued PDFs remain unchanged until an administrator uses
“Refresh certificate design” in the student directory; this replaces the stored
PDF while keeping its certificate number and existing QR verification links.

---

## URLs

| URL | Description |
|-----|-------------|
| `/` | Home page |
| `/about` | About page |
| `/services` | Services page |
| `/portfolio` | Portfolio page |
| `/testimonials` | Testimonials page |
| `/contact` | Contact page |
| `/blog` | Blog listing page |
| `/blog/:slug` | Individual blog post |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |
| `/cookies` | Cookie policy |
| `/admin` | Admin dashboard (redirects to `/admin/login` when signed out) |
| `/admin/login` | Admin login page |
| `/academy/admin/login` | MITA Academy administrator login |
| `/academy/admin/admissions` | Review applications, approve admissions, and retry failed SMS |
| `/academy/admin/programs` | Add programs, set semester fees, and manage scholarships |
| `/academy/admin/students` | Student directory with full registration details |
| `/academy/admin/instructors` | Academy instructor accounts and course assignments |
| `/instructor/login` | MITA Academy instructor login |
| `/instructor/dashboard` | Instructor teaching dashboard |
| `/api/health` | API health check |

---

## Admin Dashboard

Access at `/admin` (redirects to `/admin/login` when signed out). The gate is
`app/middleware.ts`, which verifies the signed `admin_auth` cookie server-side;
the API enforces auth on every write endpoint as well.

**Admin login:** `admin` / the password configured with `ADMIN_PASSWORD` before
first boot. No default administrator password is provided.

| Section | What you can do |
|---------|----------------|
| Dashboard | Overview stats — posts, messages, subscribers |
| Blog Posts | Create, edit, delete, publish/unpublish posts (markdown editor with live preview) |
| Messages | Read and manage contact form submissions |
| Newsletter | View/remove subscribers, send email tips |
| Testimonials | Create, edit, publish/unpublish, delete client reviews — shown on `/testimonials` |
| Projects | Create, edit, publish/unpublish, delete portfolio case studies — shown on `/portfolio` |
| Settings | Change admin password and contact info; review and publish trusted companies |

### Site content pipeline

Admin-managed content reaches the public site through read-only content
routes (`app/api/content/*`):

- `GET /api/content/testimonials` — published testimonials
- `GET /api/content/projects` — published projects
- `GET /api/content/settings` — public contact info and explicitly reviewed trusted companies

Testimonials and portfolio case studies are shown only when published in the
admin. Trusted-company names are shown only after an administrator reviews and
saves them. If no content is published or the content API is unavailable, the
site does not substitute sample client claims.

Contact call-to-action links preselect a service where applicable and attach a
first-party placement label to an enquiry only when the visitor submits the
contact form. The admin dashboard aggregates those submitted enquiries by
placement; it does not track page views or visitor identities.

---

## API Endpoints

Same surface as before, now served by Next.js route handlers under
`app/api/**/route.js` (single origin, no rewrites):

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login (sets a signed httpOnly cookie) |
| POST | `/api/auth/logout` | Logout (clears the cookie) |
| GET | `/api/auth/me` | Check auth state |
| PUT | `/api/auth/password` | Change password (auth) |

### Blogs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/blogs` | Published posts (public) |
| GET | `/api/blogs/slug/:slug` | Single published post by slug (public) |
| GET | `/api/blogs/:id` | Single post (public) |
| POST | `/api/blogs` | Create post (auth) |
| PUT | `/api/blogs/:id` | Update post (auth) |
| DELETE | `/api/blogs/:id` | Delete post (auth) |
| PATCH | `/api/blogs/:id/publish` | Publish post (auth) |
| PATCH | `/api/blogs/:id/unpublish` | Unpublish post (auth) |

### Messages / Newsletter / Contact / Content / Images / Manage
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/contact` | Submit contact form (public) |
| GET/PATCH/DELETE | `/api/messages(/:id)(/read)` | Manage messages (auth) |
| POST | `/api/newsletter` | Subscribe (public) |
| GET/DELETE | `/api/newsletter/subscribers(/:email)` | Subscribers (auth) |
| POST | `/api/newsletter/send` | Send email tip (auth) |
| GET | `/api/content/{testimonials,projects,settings}` | Public read-only content |
| GET | `/api/images/:id` | Uploaded image bytes (public) |
| CRUD | `/api/manage/{testimonials,projects,settings,upload...}` | Admin CRUD (auth) |

---

## Deployment — Vercel (recommended)

The app deploys as a standard **Next.js project** — no rewrites, no single
function. Vercel automatically serves the static pages from the edge, the
dynamic routes (`/blog/[slug]`, `/admin/*`) from SSR functions, and every
`app/api/**/route.js` as a Vercel Function. Auth is a stateless signed cookie
(survives cold starts) and every write goes to **PostgreSQL** (the Vercel
filesystem is read-only).

### 1. Create a PostgreSQL database
Use **Vercel Postgres** (or any Postgres provider) and copy the connection
string.

### 2. Add environment variables (on Vercel)
Set these in **Project → Settings → Environment Variables**:

| Variable | Value |
|----------|-------|
| `POSTGRES_URL` | the PostgreSQL connection string (required) |
| `ACADEMY_DATABASE_URL` | the connection string for a separate Academy PostgreSQL database |
| `SESSION_SECRET` | a long random string (required — signs admin and staff portal cookies) |
| `CRON_SECRET` | a long random secret used to authenticate scheduled cleanup and reminder jobs |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | your Gmail address |
| `SMTP_PASS` | Gmail App Password |
| `SMTP_FROM` | `support@menositconsult.com` |
| `RECIPIENT_EMAIL` | where enquiries are delivered |
| `ACADEMY_MNOTIFY_API_KEY` | private mNotify API key for admission SMS |
| `ACADEMY_MNOTIFY_SENDER` | mNotify-approved sender ID, up to 11 characters |
| `ADMIN_PASSWORD` | the admin password to seed (see step 4) |
| `ACADEMY_ADMIN_EMAIL` | `academy@menositconsult.com` or your chosen first-admin email |
| `ACADEMY_ADMIN_PASSWORD` | a unique, strong password for the first Academy admin |

### 3. Deploy

```bash
npm i -g vercel
vercel          # links & deploys a preview
vercel --prod   # production
```

### 4. Connect the custom domain

The production site uses **https://menositconsult.com** as its primary domain,
and MITA Academy uses **https://academy.menositconsult.com**. In **Vercel →
Project → Settings → Domains**, add `menositconsult.com`,
`academy.menositconsult.com`, and `staff.menositconsult.com`, then configure
the DNS records Vercel displays at your domain registrar. Requests to the Academy subdomain root open the Academy
landing page; student and admin portal paths remain under `/academy`, and
instructor paths remain under `/instructor`.

Set `SITE_URL=https://menositconsult.com` and
`ACADEMY_SITE_URL=https://academy.menositconsult.com` for Production, then
redeploy. The variables keep main-site email links on the main domain and
Academy application, admission, and instructor invitation links on the Academy
subdomain. Set `STAFF_SITE_URL=https://staff.menositconsult.com` so staff
invitation and task emails link to the separate staff portal. Staff accounts
are invited from Admin → Staff Portal; the one-time setup link expires after
7 days. Staff sign in at `https://staff.menositconsult.com`, where they can
review and discuss assigned tasks, share task files, track time, read team
announcements, view deadlines and events, request leave, download shared
documents, and manage their profile and password. Administrators can create
staff teams and assign tasks, announcements, and events to a team. The portal
also includes in-app notifications, task priorities and due-date filters, a
per-staff workload overview, and an activity log for administrative and staff actions.

### Academy homepage media

The homepage uses illustrative stock media, not footage or photos of MITA
students. Video: [Legacy of Fire on Pexels](https://www.pexels.com/video/students-engaged-in-computer-lab-learning-31667523/).
Photo: [Monstera Production on Pexels](https://www.pexels.com/photo/black-man-writing-in-notebook-while-doing-homework-6238107/).
Both are used under the [Pexels License](https://www.pexels.com/license/), which
allows free use without required attribution.

### Main-site stock imagery

The corporate site uses representative stock photography, not Menos iT Consult
staff, clients, or evidence of completed projects. Administrators may set a blog
cover image per post; a topic-matched stock image is used when a post has no
cover. These Pexels images are locally optimized WebP files:

- `business-teamwork.webp` — Pexels photo [3184291](https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg)
- `collaborative-planning.webp` — Pexels photo [3184306](https://images.pexels.com/photos/3184306/pexels-photo-3184306.jpeg)
- `digital-security.webp` — Pexels photo [3861969](https://images.pexels.com/photos/3861969/pexels-photo-3861969.jpeg)
- `network-infrastructure.webp` — [Network cables on a patch panel](https://www.pexels.com/photo/numerous-wires-mounted-into-patch-panel-5087172/) by Pexels
- `cloud-computing.webp` — [IT professional beside server racks](https://www.pexels.com/photo/software-engineer-standing-beside-server-racks-1181354/) by Pexels
- `web-development.webp` — [Programming code on screen](https://www.pexels.com/photo/close-up-view-of-programming-code-on-screen-41691713/) by Pexels
- `software-development.webp` — [Developer working at a computer](https://www.pexels.com/photo/man-writing-a-code-on-a-computer-and-laptop-9553905/) by Pexels
- `it-support.webp` — [Technician repairing a laptop](https://www.pexels.com/photo/a-woman-repairing-laptop-16385070/) by Pexels
- `data-center.webp` — [Data center server racks](https://www.pexels.com/photo/data-center-server-racks-with-active-equipment-37730212/) by Pexels

They are used under the [Pexels License](https://www.pexels.com/license/).

### 5. Database
No migration step is required — the app creates and seeds the schema
automatically on the first request after `POSTGRES_URL` is set. To seed ahead
of time instead:

```bash
cd backend
set POSTGRES_URL=postgresql://...
set ADMIN_PASSWORD=your-secure-password
node migrate.js
```

> **Login at `https://menositconsult.com/admin`** with `admin` / the
> `ADMIN_PASSWORD` you seeded.

---

## Deployment (self-hosted VM)

1. Create a VM (Ubuntu 22.04+), install Node.js 20+ and PostgreSQL
2. Clone the repo and run `npm install` at the project root
3. Set `POSTGRES_URL`, `ACADEMY_DATABASE_URL`, `SESSION_SECRET`, SMTP vars,
   `ACADEMY_MNOTIFY_API_KEY`, `ACADEMY_MNOTIFY_SENDER`, `ADMIN_PASSWORD`,
   `ACADEMY_ADMIN_EMAIL` and `ACADEMY_ADMIN_PASSWORD`.
4. Build and run the Next.js app behind Nginx/PM2:
   ```bash
   npm run build
   pm2 start npm --name menos-it -- start   # Next.js server (site + API)
   ```
   Or run only the API with the legacy Express server:
   `pm2 start backend/server.js --name menos-it-api`
5. Proxy port 80 → 3000 with Nginx; add SSL with Certbot

---

## Tech Stack

- **Frontend:** React 19 + Next.js 15 (App Router), plain CSS (no framework)
- **Admin:** React SPA under `/admin` with server-side cookie gate
- **API:** Next.js Route Handlers (Node runtime); legacy Express server kept for self-hosting
- **Auth:** Stateless httpOnly signed cookie (cookie-signature) + bcryptjs
- **Email:** Nodemailer (Gmail SMTP)
- **Storage:** PostgreSQL (`pg` driver); seed data in `backend/data/*.json`; images in Cloudflare R2 / Postgres
- **Deployment:** Vercel (Next.js) or a self-hosted VM behind Nginx/PM2
- **Font:** Inter (Google Fonts, degrades to system-ui offline)

---

## Contact

**Menos iT Consult**
Accra, Greater Accra Region, Ghana
info@menositconsult.com
