# ZYROX NetMind AI - Reports & Logs

One screen, front end and back end, ready to open in VS Code and hand to the team.
It is the **Reports & Logs** page only: no other ZYROX page is implemented here.

```
frontend/  React 18 + Vite 5 + TypeScript + Tailwind 3
           react-router-dom - axios - lucide-react - @tanstack/react-table
backend/   FastAPI + Uvicorn + Pydantic v2 + SQLAlchemy 2 + Alembic + python-dotenv
```

Every control on the page does something real: the table is fed by FastAPI over
Axios, Export CSV downloads a CSV built by the API from the same filters, Generate
PDF builds a real multi-page PDF on the server, the Audit Log approval buttons
write to the database, and the scheduler emails the PDFs through a local outbox
until real SMTP is configured.

---

## 1. التشغيل السريع

**الباك (terminal أول):**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # ويندوز: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # ويندوز: copy .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

**الفرونت (terminal تاني):**

```bash
cd frontend
npm install
cp .env.example .env               # ويندوز: copy .env.example .env
npm run dev
```

افتح `http://127.0.0.1:5173` - الصفحة الرئيسية هي Reports & Logs.
الـAPI docs على `http://127.0.0.1:8000/docs`.

على ويندوز تقدر تشغل الباك بدبل كليك على `backend/run-api.bat`.
على ماك/لينكس: `./backend/run-api.sh`.

---

### تشغيل الصفحة من الموبايل (نفس الواي فاي)

دبل كليك على `dev-lan.cmd` بدل `dev.cmd`. الشباك هيطبع عنوان اللاب على الشبكة
ولينك الموبايل، مثال `http://192.168.1.23:5173` - افتح اللينك ده من الموبايل.

- الموبايل واللاب لازم يكونوا على نفس شبكة الواي فاي (مش شبكة الضيوف).
- أول مرة بس: ويندوز هيسأل عن الفايروول لـ Node.js و Python. علّم على **Private networks** واضغط Allow. لو قفلت الرسالة، الموبايل مش هيوصل للاب.
- لو العنوان اللي طبعه اللينك مش صح: اكتب `ipconfig` في CMD، وخد `IPv4 Address` اللي تحت كارت الواي فاي، وافتح `http://العنوان:5173` من الموبايل.
- `dev.cmd` فضل زي ما هو للشغل على اللاب لوحده.

الفرونت بيسمع على كل الشبكات (بورت 5173)، والـAPI على `0.0.0.0:8000`، والصفحة
بتنادي نفس العنوان اللي اتفتحت منه على بورت 8000 - يعني موبايل فاتح
`192.168.1.23:5173` بينادي `192.168.1.23:8000` لوحده.

الـAPI بيقبل أي أوريجن على شبكة محلية (`192.168.x.x` و `10.x.x.x` و `172.16-31.x.x`)
غير الـlocalhost، عشان طلبات الموبايل تعدي الـCORS. ده إعداد ديمو لفريق شغال على
شبكة واحدة، مش إعداد نشر: قبل ما الـAPI يبقى متاح من نت حقيقي، اقفل
`CORS_ORIGINS` و `CORS_ORIGIN_REGEX` على الأوريجنز بتاعتكم بس.

---

## 2. تشغيل الصفحة من VS Code

بعد ما تفتح فولدر المشروع في VS Code (`File -> Open Folder`):

1. مرة واحدة بس: `Ctrl+Shift+P` -> **Tasks: Run Task** -> **ZYROX: install web dependencies**.
2. بعد كده: `Ctrl+Shift+P` -> **Tasks: Run Task** -> **ZYROX: run Reports & Logs**.

الأمر التاني بيشغّل الـAPI والفرونت مع بعض، وبيفتح المتصفح لوحده لما الاتنين يردّوا.
(أول تشغيل للـAPI بيجهّز الـvenv وينزّل المكتبات ويعمل الداتابيز، فاستنى شوية.)

على ويندوز، دبل كليك على `dev.cmd` في فولدر المشروع بيعمل نفس الحاجة من غير VS Code خالص.

**مهم:** زرار Open with Live Server مش هيشغّل React ولا الباك. الصفحة محتاجة Vite
(اللي بيترجم TypeScript) والـAPI على البورت 8000. لو فتحت `index.html` على طول هتلاقي صفحة فاضية.

### One-click from VS Code (English)

Open the project folder, then `Ctrl+Shift+P` -> **Tasks: Run Task**:

| Task | What it does |
| --- | --- |
| `ZYROX: install web dependencies` | `npm install` in `frontend/` - run once |
| `ZYROX: run Reports & Logs` | Starts the API + Vite, then opens <http://127.0.0.1:5173/reports> once both answer |
| `ZYROX: start API` / `ZYROX: start web` | Each half on its own, if you prefer two terminals |
| `ZYROX: check both servers are up` | Readiness check only (exit 0 = both up), no browser |

On Windows, double-clicking `dev.cmd` does the same without VS Code. On macOS/Linux
use `./dev.sh`. The readiness check is `scripts/open-preview.mjs`: it polls
`/api/health` and the Vite page, and if either is missing it prints which one and
exits non-zero - it never serves a stand-in page.

**Live Server will not work here.** Right-click -> Open with Live Server serves a
single HTML file; this page needs Vite to compile TypeScript and the FastAPI
process on port 8000 for its data.

**What was actually run:** the macOS/Linux path (`dev.sh`, `run-api.sh`, the
readiness script, `npm run dev`, the browser) was executed end to end on Linux.
The Windows files (`dev.cmd`, `dev-lan.cmd`, `run-api.bat`) were written to avoid the
usual traps and reviewed statically, but no Windows machine was available here, so they
have not been executed. Their Linux twins (`dev.sh`, `dev-lan.sh`, `run-api.sh`) were
run end to end, including the LAN address: the API answered on the machine's own LAN
address, Vite served the page there, and the page's API calls went to that address. They are plain `cmd` scripts with quoted paths
(`start /D "..."`), `npm.cmd` instead of `npm`, an explicit
`\.venv\Scripts\python.exe` instead of a bare `pip`/`uvicorn`, and a check after
every step that stops with the reason instead of continuing. If one still fails
on your machine, the message it prints says which step and why.

---

## 3. Run it (English)

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # Windows: copy .env.example .env
alembic upgrade head                 # creates app.db
python -m app.seed                   # 60 events, 16 audit entries, 4 schedules, 3 PDFs
uvicorn app.main:app --reload --port 8000
```

- API: <http://127.0.0.1:8000> - Swagger: <http://127.0.0.1:8000/docs>
- `python -m app.seed --reset` wipes the demo tables and re-inserts them.
- Seed data covers the **last 11 days up to now**, so the date filter, the daily
  and weekly reports and the Recent Reports list all have something to show on
  the day you run it. Real timestamps come from whatever your team's API serves.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env                 # VITE_API_URL=http://127.0.0.1:8000
npm run dev
```

- App: <http://127.0.0.1:5173> (redirects to `/reports`)
- Production build: `npm run build`, then `npm run preview`
- Type check only: `npm run typecheck`

### Open it from your phone (same Wi-Fi)

Double-click `dev-lan.cmd` instead of `dev.cmd`. It prints this machine's address on
the network and the exact phone link (e.g. `http://192.168.1.23:5173`), then opens that
same link on the laptop so you can see it work before handing it to the phone.

- Phone and laptop on the same Wi-Fi, not a guest network.
- First time only: Windows Defender Firewall asks about Node.js and Python. Tick
  **Private networks** and click Allow. If you dismissed it, the phone cannot reach
  the laptop until you allow it in the firewall settings.
- If the printed address is wrong, run `ipconfig`, take the `IPv4 Address` of the Wi-Fi
  adapter, and open `http://<that address>:5173` on the phone.

How it is wired: Vite listens on every interface (`server.host: true`, port 5173), the
API listens on `0.0.0.0:8000`, and the page calls the host it was opened from on port
8000 (`frontend/src/api/resolveApiUrl.ts`). A phone on `192.168.1.23:5173` therefore
calls `192.168.1.23:8000` with no configuration. `VITE_API_URL`, when set, still wins -
except a `127.0.0.1` value viewed from another device, which can never work there.

CORS: `backend/.env` -> `CORS_ORIGINS` covers localhost on 5173 and 4173, and
`CORS_ORIGIN_REGEX` (`backend/app/config.py`) additionally accepts any origin on a
private LAN range (`192.168.x.x`, `10.x.x.x`, `172.16-31.x.x`). That is a demo setting
for one team on one network, not a deployment setting: restrict both before the API is
reachable from a real network.

---

## 4. The seven requirements, and where each one lives

| # | Requirement (from the brief) | Implemented as |
| --- | --- | --- |
| 1 | Show every event with its time, severity, device and message | `events` table has `occurred_at`, `severity`, `source`, `device`, `category`, `message`, `details`. Table shows time/severity/source/message; the modal and the CSV show the device and category too |
| 2 | Filter events by date, severity and event source | Server-side filters on `GET /api/events` (`date_from`, `date_to`, `severity`, `source`, `search`). The CSV export uses the same filter code |
| 3 | Audit Log: who did what on the network, and whether it was approved | Real `audit_log` table (actor, role, action, target, result, approved_by, approved_at, ticket, IP). The Review button writes a decision through `POST /api/audit/{id}/decision` |
| 4 | Daily, weekly or user-defined period reports, downloadable as PDF | Generate Report panel: Daily / Weekly / **Custom from-to dates**. The API validates the range and renders a real multi-page PDF for that period only |
| 5 | Schedule reports and send them by email automatically | `scheduled_reports` table + a background scheduler thread + `report_deliveries` log. "Send now" runs a schedule immediately |
| 6 | List previous reports and download them | `report_files` table; the PDF bytes are stored on disk so a download returns the exact file that was generated |
| 7 | Export the event log as CSV | `GET /api/events/export.csv` (plus `GET /api/audit/export.csv`), UTF-8 with a BOM so Excel opens it correctly |

### What changed versus the earlier prototype

- The Audit Log tab used to be a regex over event messages. It now has its own
  table with real approval fields and a working approve/deny action.
- Custom periods used to be a fixed list of hardcoded dates. They are now real
  date inputs, validated on the server.
- Reports used to be re-rendered from live data on every download, so an old
  report would show today's numbers. The PDF is now written once and kept.
- Scheduling was a toggle that stored a flag. It now generates and delivers the
  report, and records every delivery attempt.
- CSV export ignored the date filters. It now matches exactly what is on screen.

---

## 5. Email delivery: what is real today, and what is not

`backend/.env` -> `MAIL_TRANSPORT` decides how a report leaves the API.

**`outbox` (default, what you are running now)**

- The message is written to `backend/outbox/<timestamp>-<report>.pdf.eml`.
- The PDF is a real base64 attachment inside that file; open it in any mail
  client to see exactly what the recipient would get.
- Nothing leaves the machine. No SMTP account, no keys, no risk of mailing a
  teammate by accident.
- The page says so: the Scheduled Reports card prints the outbox notice, and
  the delivery log shows `Local outbox` for every send.

**`smtp` (what the team switches on for production)**

```env
MAIL_TRANSPORT=smtp
MAIL_FROM=reports@your-domain
SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_STARTTLS=true
```

A failed send is recorded in `report_deliveries` with the reason, and the badge
in the delivery log turns red. `GET /api/reports/mail-status` reports whether
real delivery is configured, which is what the UI notice reads.

### Setup the team still needs before production delivery works

1. **SMTP credentials and a real `MAIL_FROM`** on a domain you own (SPF/DKIM
   configured), and `MAIL_TRANSPORT=smtp`. Until then every send lands in the
   outbox.
2. **Real recipient addresses.** Seeded schedules point at `@zyrox.io`
   placeholders. Edit them in the database or through
   `PATCH /api/reports/scheduled/{id}` with `{"recipients": "..."}`.
3. **A scheduler that survives deploys.** The built-in thread is fine for a
   single process. With `uvicorn --workers N` each worker would mail every
   report N times: either run one worker, or move `app/scheduler.py:tick()` into
   cron / a worker process.
4. **Persistent storage.** `backend/storage/reports` must be a volume that is
   not wiped on deploy, or old report downloads will be regenerated.
5. **Postgres instead of SQLite** if more than one instance writes.
   Set `DATABASE_URL=postgresql+psycopg://...` and run `alembic upgrade head`.
6. **Auth.** There is no login in this package on purpose: your app already has
   one. `audit_log.actor` and the reviewer name in the decision modal are where
   your authenticated user plugs in (see `INTEGRATION.md`).
7. **CORS.** Replace the localhost list in `CORS_ORIGINS` with your real origins.
8. **Arabic in PDFs.** The bundled PDF writer uses the base-14 Helvetica fonts,
   which are Latin-1 only. Arabic text in a report would be dropped; switch
   `app/pdf.py` for a writer that embeds a TTF (ReportLab or WeasyPrint) if the
   reports need Arabic.

---

## 6. Notes worth knowing

- **Timestamps are UTC everywhere.** They are stored naive-UTC and served with a
  `Z`, and the table renders them in UTC so log times match the source system.
  To show the visitor's local time, drop `timeZone: 'UTC'` in
  `frontend/src/lib/format.ts`.
- **Paging and sorting run on the server**, so "Showing 1-5 of 60 events" is the
  real total for the active filters, not a slice of the first hundred rows.
- **The PDF is multi-page** and paginates properly; long periods are not cut off.
- **Colours** live in one place: `frontend/src/styles/zyrox-theme.css` (`:root`)
  mapped in `frontend/tailwind.config.js` under `colors.z`. The values are the
  official palette sheet.
- **Demo login:** none. See item 6 above.
