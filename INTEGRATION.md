# Handing this to the team

Two kinds of file live in this package:

- **Integration files** - your page and the code it needs. These go into the
  team's project.
- **Preview shell** - the sidebar, top bar, routing and build config that exist
  only so the page runs on its own in VS Code. Your app already has all of it.

Nothing in the preview shell is a ZYROX page other than Reports & Logs, and the
preview sidebar lists that one entry only.

---

## 1. Frontend: exactly which files to send

### Integration files (16)

| File | Why it is needed |
| --- | --- |
| `src/pages/ReportsLogs.tsx` | The page itself |
| `src/components/reports/EventsTable.tsx` | Events tab table (server paging + sorting) |
| `src/components/reports/AuditLogTable.tsx` | Audit Log tab table |
| `src/components/reports/GenerateReportPanel.tsx` | Daily / weekly / custom period + PDF |
| `src/components/reports/ScheduledReportsCard.tsx` | Schedules, toggles, Send now |
| `src/components/reports/RecentReportsCard.tsx` | Recent Reports list |
| `src/components/reports/ReportsPanel.tsx` | Reports tab: all files + delivery log |
| `src/components/reports/DetailModals.tsx` | Event details + audit approve/deny dialogs |
| `src/components/ui.tsx` | Badges, toggle, panel header, notices |
| `src/components/icons.tsx` | ZYROX mark, severity glyphs, PDF badge |
| `src/api/client.ts` | Axios instance + typed calls |
| `src/api/types.ts` | Response types |
| `src/lib/format.ts` | Date/time/size formatting, pagination window |
| `src/lib/useAsync.ts` | Small data-loading hook |
| `src/styles/zyrox-theme.css` | Palette variables + `.panel` / `.field` / `.select` / `.btn-primary` / `.badge` |
| `tailwind.config.js` | The `colors.z.*` block (and the shadow/gradient keys) |

Dependencies to have in the team's `package.json`:
`react`, `react-dom`, `react-router-dom`, `axios`, `lucide-react`,
`@tanstack/react-table` (versions in `frontend/package.json`).

### Preview shell (do not merge)

| File | What it is |
| --- | --- |
| `src/main.tsx` | Mounts the app; imports the Inter font and the theme CSS |
| `src/App.tsx` | The preview route table (`/reports` only) |
| `src/components/AppShell.tsx` | Sidebar + top bar + scroll area |
| `src/components/Sidebar.tsx` | The ZYROX sidebar from the design, with Reports & Logs as its only entry |
| `src/components/TopBar.tsx` | Search pill, bell, avatar |
| `src/styles/shell.css` | `.nav-item` and the topbar texture |
| `index.html`, `vite.config.ts`, `tsconfig.json`, `postcss.config.js`, `.env.example` | Local build setup |

### Merge steps

1. Copy the 16 integration files into the same paths in the team's `src/`.
   If their structure differs, keep the relative imports consistent (the page
   imports `../api/client`, `../components/reports/*`, `../lib/*`).
2. Add the `colors.z` block from `tailwind.config.js` to their Tailwind config,
   plus `boxShadow.glow-*`, `backgroundImage.panel-grad` / `active-grad` /
   `cta-grad`, `keyframes.fade-in` and `fontSize.2xs`.
3. Import `src/styles/zyrox-theme.css` once in their app entry, **after**
   `@tailwind base/components/utilities`. If they already have a global CSS file,
   paste its `:root` variables and the `@layer components` block into it instead
   of importing a second stylesheet.
4. Mount the page on their route, e.g.
   `<Route path="/reports" element={<ReportsLogs />} />`, inside their existing
   layout. The page renders a `<div className="space-y-4">` and nothing else, so
   it drops into any shell.
5. Point `VITE_API_URL` at their API, or change `API_URL` in
   `src/api/client.ts` to whatever their environment variable is called.

---

## 2. Backend: everything is integration

| Path | Purpose |
| --- | --- |
| `app/main.py` | FastAPI app, CORS, routers, `/api/health` |
| `app/config.py` | Settings from `.env` |
| `app/database.py` | Engine, session, `Base` |
| `app/models.py` | `events`, `audit_log`, `report_files`, `scheduled_reports`, `report_deliveries` |
| `app/schemas.py` | Pydantic v2 request/response shapes |
| `app/routers/events.py` | List, summary, CSV export, detail |
| `app/routers/audit.py` | List, summary, decision, CSV export |
| `app/routers/reports.py` | Generate, download, mail status, deliveries |
| `app/routers/schedules.py` | List, update, run now |
| `app/reporting.py` | Report content, PDF render, delivery, next-run maths |
| `app/pdf.py` | Dependency-free multi-page PDF writer |
| `app/mailer.py` | Outbox / SMTP transports |
| `app/scheduler.py` | Background thread that fires due schedules |
| `app/timeutils.py` | One UTC convention |
| `alembic/` + `alembic.ini` | One migration: `0001_initial` |
| `requirements.txt`, `.env.example`, `run-api.sh`, `run-api.bat` | Setup |

`app/seed.py` is demo data only - useful for local work, not needed in their
deployment.

### Merge steps

1. Copy `app/` next to their application package (or merge the routers into it).
2. In their `main.py`:
   `app.include_router(events.router, prefix="/api")` and the same for `audit`,
   `schedules`, `reports`. Order matters only in that `reports` must be included
   after `schedules`, because `/api/reports/scheduled` is a literal path.
3. Run `alembic upgrade head` against their database, or copy
   `alembic/versions/0001_initial.py` into their migrations and set
   `down_revision` to their current head.
4. Add the `MAIL_*`, `SMTP_*`, `STORAGE_DIR` and `SCHEDULER_*` values from
   `.env.example` to their config, and start the scheduler in their lifespan
   handler (`app/scheduler.py` -> `scheduler.start()`).
5. **Auth:** replace `requested_by` in `ReportGenerateRequest` and the reviewer
   name in the audit decision with their authenticated user, e.g.
   `actor = current_user.email`. The audit `actor` column is the natural place
   for their identity provider; nothing else needs to change.

### API surface

```
GET    /api/health
GET    /api/events                ?severity&source&search&date_from&date_to&sort_by&sort_dir&page&page_size
GET    /api/events/summary
GET    /api/events/export.csv     same filters as the list
GET    /api/events/{id}
GET    /api/audit                 ?result&actor&search&date_from&date_to&sort_by&sort_dir&page&page_size
GET    /api/audit/summary
POST   /api/audit/{id}/decision   {result: approved|denied, approved_by}
GET    /api/audit/export.csv
GET    /api/reports/scheduled
PATCH  /api/reports/scheduled/{id}   {is_active, recipients, cadence, hour, minute}
POST   /api/reports/scheduled/{id}/run
GET    /api/reports/recent        ?limit
POST   /api/reports/generate      {frequency, report_type, period_start, period_end, requested_by}
GET    /api/reports/{id}/download
GET    /api/reports/deliveries    ?limit
GET    /api/reports/mail-status
```

---

## 3. What not to commit

Already in `.gitignore`, but worth saying out loud:

```
node_modules/     dist/          .env          *.local
.venv/  venv/     __pycache__/   *.pyc
app.db  app.db-journal           (SQLite demo database)
outbox/                          (local .eml test mails)
storage/                         (generated PDFs)
```

Also: never commit SMTP passwords. `backend/.env` stays local; ship
`.env.example` only.

---

## 4. GitHub or ZIP?

Both work, and the files are the same either way.

- **If the team already has a repo:** create a branch, e.g.
  `feature/reports-and-logs`, add the integration files there, open a pull
  request. This is the better path - the reviewer can see the diff, and your
  work lands next to theirs.
- **If there is no repo yet, or you just need them to see it now:** send the ZIP.
  It unzips to one folder and runs without any of their code, which makes it easy
  for them to try before merging.
- Do **not** create a brand-new empty repo just to hold this page if a team repo
  exists; you would end up with two sources of truth for the same files.

Either way, tell them which files are the integration set (section 1) so nobody
copies the preview sidebar over their own.
