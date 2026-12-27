# Universal Online Learning System (LMS)

Universal Training and Business Consultancy Service Company (Est. 2017) — accredited digital training platform for Ethiopian and international professionals.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router, Server Actions) |
| Database | SQLite (`node:sqlite` WAL mode, `data/lms.sqlite`) — migrated from Supabase PostgreSQL |
| Live Classroom | Native WebRTC (`RTCPeerConnection` + signaling API, screen share, chat, hand raise) |
| Auth | Cookie-based sessions (scrypt hashing) |
| Payments | Receipt upload + Admin approval (SantimPay ready) |
| Process Manager | PM2 cluster mode |
| File Storage | Local disk streaming (`data/uploads/`) + YouTube embed support |
| PDF Processing | unpdf |
| Email | Nodemailer (SMTP) |
| SMS | Webhook (configurable) |

---

## Project Structure

```
lms/
├── app/
│   ├── admin/          # Admin & instructor dashboard
│   ├── api/            # REST API routes (courses, live, upload, exams, certs)
│   ├── auth/           # Login & register pages
│   ├── complete/       # Course completion & auto-code certificate page
│   ├── dashboard/      # Trainee dashboard
│   ├── exam/           # Timed exam UI
│   ├── learn/          # Lesson viewer (Video upload + YouTube embed)
│   ├── live/           # Teacher Live Studio (class picker + online students)
│   ├── meet/           # Native WebRTC Live Classroom
│   ├── certificate/    # Branded PDF certificate renderer with logo & QR
│   ├── verify/         # Public certificate verification
│   └── actions.js      # All server actions
├── lib/
│   ├── auth.js         # Session management
│   ├── course.js       # Course state & grading logic
│   ├── db.js           # SQLite (node:sqlite) WAL database & streaming save
│   ├── security.js     # CSRF, rate limiting, encryption
│   ├── santimpay.js    # Payment gateway
│   └── settings.js     # Platform settings
├── data/
│   ├── lms.sqlite      # Primary SQLite database (gitignored)
│   └── uploads/        # Uploaded videos, receipts & materials (gitignored)
├── tests/
│   └── api.test.mjs    # Full API test suite (46 tests)
├── deploy.bat          # Safe build + restart script
└── ecosystem.config.cjs # PM2 cluster config
```

---

## Grading System

| Assessment | Weight |
|-----------|--------|
| Test 1 | 20% |
| Test 2 | 20% |
| Test 3 | 20% |
| Final Exam | 40% |
| **Total** | **100%** |

- Pass mark: **60%**
- Sequential lock: each lesson/module must be completed before the next unlocks
- Certificate issued only after admin approval of trainee request

---

## User Roles & Flow

```
super (Admin)
  └── creates staff accounts, manages all settings

instructor
  └── creates courses, lessons, questions, publishes content

approver
  └── approves enrollments, issues certificates

trainee
  └── registers → enrolls → pays → approved → learns → requests cert → receives cert
```

---

## First-Time Setup

### Requirements
- Node.js 22.13+
- PostgreSQL (Supabase recommended)
- PM2 (`npm install -g pm2`)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
copy .env.example .env
```

Edit `.env`:
```env
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=YourStrongPassword
APP_URL=http://YOUR_SERVER_IP:3000

DATABASE_URL=postgresql://user:password@host:5432/dbname

# Optional — for welcome emails
SMTP_URL=smtp://user:pass@smtp.example.com:587

# Optional — for SMS notifications
SMS_WEBHOOK_URL=https://your-sms-provider.com/send

# SantimPay (payment gateway)
SANTIMPAY_MERCHANT_ID=
SANTIMPAY_PUBLIC_KEY=
SANTIMPAY_PRIVATE_KEY=
SANTIMPAY_BASE_URL=https://services.santimpay.com
```

> ⚠️ `APP_URL` must match the IP/domain users access the site from (e.g. `http://192.168.1.7:3000`)

### 3. Development mode
```bash
npm run dev
```

---

## Production Deployment

### Build & Start (always use deploy.bat)
```bash
.\deploy.bat
```

This script:
1. Runs `npm run build`
2. Only restarts PM2 if build succeeds
3. Prevents "Internal Server Error" from stale builds

> ⚠️ Never run `pm2 restart lms` directly without building first — always use `.\deploy.bat`

### PM2 Commands
```bash
pm2 status          # view all 8 instances
pm2 monit           # real-time CPU & memory
pm2 logs lms        # view logs
pm2 logs lms --err  # view errors only
```

### Auto-start on Windows reboot
Run once in PowerShell as Administrator:
```powershell
pm2 save
$action = New-ScheduledTaskAction -Execute "pm2" -Argument "resurrect"
$trigger = New-ScheduledTaskTrigger -AtStartup
Register-ScheduledTask -TaskName "PM2-LMS" -Action $action -Trigger $trigger -RunLevel Highest
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/health` | — | Health check |
| POST | `/api/auth/register` | — | Register trainee |
| POST | `/api/auth/login` | — | Login |
| POST | `/api/logout` | — | Logout |
| GET | `/api/courses` | — | List courses |
| POST | `/api/courses` | instructor | Create course |
| GET | `/api/courses/:id` | — | Get course |
| PATCH | `/api/courses/:id` | instructor | Update course |
| DELETE | `/api/courses/:id` | super | Delete course |
| GET | `/api/courses/:id/lessons` | — | List lessons |
| POST | `/api/courses/:id/lessons` | instructor | Add lesson |
| GET | `/api/courses/:id/lessons/:lessonId` | enrolled | Get lesson |
| PATCH | `/api/courses/:id/lessons/:lessonId` | instructor | Update lesson |
| DELETE | `/api/courses/:id/lessons/:lessonId` | instructor | Delete lesson |
| GET | `/api/instructor/questions` | instructor | List questions |
| POST | `/api/instructor/questions` | instructor | Add question |
| DELETE | `/api/instructor/questions/:id` | instructor | Delete question |
| POST | `/api/exams/start` | enrolled | Start exam |
| GET | `/api/exams/:attemptId` | owner | Get attempt |
| POST | `/api/exams/:attemptId/submit` | owner | Submit exam |
| POST | `/api/progress/watch` | enrolled | Mark video watched |
| POST | `/api/progress/quiz` | enrolled | Submit lesson quiz |
| POST | `/api/cert-request` | enrolled | Request certificate |
| GET | `/api/certificates` | trainee/approver | List certificates |
| GET | `/api/verify/:serial` | — | Verify certificate |
| GET | `/api/consultancy` | auth | List consultancy requests |
| POST | `/api/consultancy` | auth | Submit consultancy request |
| PATCH | `/api/consultancy/:id` | instructor | Update consultancy |
| POST | `/api/upload` | instructor | Stream-upload large videos/materials to disk |
| GET | `/api/live` | staff | List classes with online/in-room student counts |
| POST | `/api/live` | instructor | Start a native live session |
| PATCH | `/api/live` | instructor | Update live session status |
| GET | `/api/live/:id/signal` | enrolled/staff | Poll WebRTC signals, chat & live roster |
| POST | `/api/live/:id/signal` | enrolled/staff | Join, leave, signal, chat, mute all, kick, end |
| GET | `/api/admin/audit` | super | Audit log |
| PATCH | `/api/admin/certificates/:id` | approver | Revoke/restore/edit cert |

---

## Running API Tests

Make sure the server is running, then:
```bash
node tests/api.test.mjs
```

Expected output:
```
Total: 46  ✅ 46  ❌ 0
```

To test against a different server:
```bash
BASE_URL=http://192.168.1.7:3000 node tests/api.test.mjs
```

---

## Certificate Flow

1. Trainee completes all lessons + passes all 4 exams (weighted total ≥ 60%)
2. Redirects to `/complete/:courseId` (**Start Your Training & Corporate Consultancy**)
3. Automatic `cert_req` (`pending`) is created for Admin review
4. Admin opens **"Cert Requests"** tab → clicks **"Issue Certificate"**
5. Auto-generated unique code (`UNV-YYYY-XXXXXXXXXX`) is saved in SQLite
6. Trainee downloads the branded PDF certificate (with company logo, gold seal & QR code)
7. Scanning the QR code opens `/certificate/:serial` directly; `/verify` also supports manual serial lookup

---

## Security Features

- scrypt password hashing (N=16384)
- AES-256-GCM encryption for sensitive fields
- HMAC-signed media URLs (15-min expiry)
- Rate limiting on all auth endpoints
- CSRF origin validation
- Path traversal protection on file uploads
- IDOR protection on exam attempts
- Security headers (CSP, HSTS, X-Frame-Options)
- Audit log for all admin actions

---

## Backup

Back up the `data/` folder daily (contains uploaded files).
Database is on Supabase — use the provided backup scripts:
```bash
# Windows
scripts\backup-postgres.ps1

# Linux/Mac
bash scripts/backup-postgres.sh
```

---

## Capacity

| Setup | Concurrent Users |
|-------|-----------------|
| PM2 cluster (8 cores) | ~1,500–2,000 |
| + Load balancer | 10,000+ |
