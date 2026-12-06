# Going live — credentials and deployment checklist

For whoever connects the production services and deploys. Nothing in this list has been done yet: no Supabase project has been restored or changed, nothing is deployed, and no paid service has been started. Each step needs the owner's go-ahead.

---

> **Current launch: landing page only.** With `NEXT_PUBLIC_BOOKING_SYSTEM` unset, the site needs **none** of the database or sign-in variables below. Only `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER` and (optionally) `NEXT_PUBLIC_CONTACT_EMAIL` and the search-verification codes matter. Everything below applies when the booking system is switched on (`NEXT_PUBLIC_BOOKING_SYSTEM=on`).

## D. Credentials checklist

Put these in **Vercel → Project → Settings → Environment Variables** (Production, and Preview if you use one). Never commit them. `.env.example` has placeholders only.

| Variable | Where to get it | Secret? | Required |
|---|---|:-:|:-:|
| `DATABASE_URL` | Supabase → Project Settings → Database → Connection string → **Transaction pooler** (port `6543`), with the database password filled in | 🔒 yes | ✅ |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | public by design | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page → anon / publishable key (RLS protects every table) | public by design | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → service_role / secret key. Used only to send team invitations | 🔒 yes, **never** prefix with `NEXT_PUBLIC_` | for invitations |
| `OWNER_EMAILS` | `jayvillegrove@gmail.com` (comma-separate to add more) | no | ✅ |
| `CRON_SECRET` | Generate: `openssl rand -hex 32` | 🔒 yes | ✅ |
| `RATE_LIMIT_SALT` | Generate: `openssl rand -hex 32` | 🔒 yes | ✅ |
| `NEXT_PUBLIC_SITE_URL` | The final address, e.g. `https://www.jayvillegrove.com` (no trailing slash) | no | ✅ |
| `RESEND_API_KEY` | resend.com → API Keys | 🔒 yes | optional |
| `NOTIFY_FROM_EMAIL` | A sender on a domain verified in Resend, e.g. `bookings@your-domain` | no | with Resend |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | The verified business number in international format (also settable in Property Settings) | no | optional |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Search Console / Bing Webmaster | no | optional |

Do **not** set `DEV_LOGIN_PASSWORD` or `JVG_ALLOW_FIXTURES` in production. Development sign-in and test calendar fixtures are disabled in production builds regardless.

---

## G. Deployment checklist

### 1. Supabase project (needs the owner's approval)

An existing project named **`jayville-grove`** (ref `kmpgcaozlsowpsefnsjn`, region ap-south-1) is on the free plan and currently **paused**.

- [ ] Owner confirms this is the right project to use, or asks for a new one.
- [ ] Restore it (Supabase dashboard → project → Restore). Restoring does not delete data.
- [ ] **Inspect it before changing anything.** List existing tables in Table Editor or the SQL editor. If it already holds tables named like ours (`reservations`, `guests`, `payments`…), stop and plan a migration instead of overwriting.
- [ ] Apply the schema from a machine with this folder:
  ```bash
  DATABASE_URL="postgres://…:6543/postgres" npm run db:migrate
  ```
  This is safe to repeat; applied files are tracked in `jvg_meta.migrations`. It creates the `btree_gist` extension, all tables, constraints and RLS policies.
- [ ] Supabase → Advisors → run the security advisor; expect no "RLS disabled" findings.

### 2. Supabase Auth

- [ ] Authentication → Sign In / Providers → Email: **turn off "Allow new users to sign up"**. Team members join only by invitation.
- [ ] Authentication → URL Configuration:
  - **Site URL** = your `NEXT_PUBLIC_SITE_URL`
  - **Redirect URLs** add `https://<your-domain>/admin/auth/confirm`
- [ ] Authentication → Emails → Templates:
  - **Invite user** — link to `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/set-password`
  - **Reset password** — link to `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/admin/set-password`
- [ ] Authentication → Emails → SMTP: set up custom SMTP (Resend offers SMTP). Supabase's built-in sender is for testing only and heavily rate-limited.
- [ ] Create the owner's login: Authentication → Users → **Add user** → `jayvillegrove@gmail.com` (send invitation, or set a password).
  - On first sign-in that address becomes **Owner**, because it is listed in `OWNER_EMAILS` and the villa has no owner yet.

### 3. Vercel

- [ ] Import the project (framework auto-detected). `.vercelignore` keeps the original photos out of the upload.
- [ ] Add every variable from section D, then deploy.
- [ ] **Re-add the calendar-sync schedule** (removed while the booking system is off) to `vercel.json`: `"crons": [{ "path": "/api/cron/sync-calendars", "schedule": "0 */6 * * *" }]`.
- [ ] **Cron frequency.** `vercel.json` syncs calendars every 6 hours, but Vercel's Hobby plan allows cron jobs only once a day, and a deployment with a more frequent schedule may be rejected. Choose one:
  - Vercel Pro: keep the 6-hour schedule.
  - Hobby: change the schedule to daily (e.g. `"0 1 * * *"`), raise *Calendar out-of-date after (hours)* in Property Settings to ~30 hours, and press **Sync now** before approving requests.
  - Hobby plus a free external scheduler (e.g. cron-job.org) calling `GET https://<domain>/api/cron/sync-calendars` with header `Authorization: Bearer <CRON_SECRET>` every 1–3 hours.
- [ ] Add the custom domain and set `NEXT_PUBLIC_SITE_URL` to it, then redeploy.

### 4. Smoke test after deploying

- [ ] `/admin` sends you to sign-in; sign in as the owner; Overview loads.
- [ ] Property Settings: enter the real rates, fees, deposit %, check-in and check-out times, and the WhatsApp number once verified.
- [ ] Open `/book` on a phone, pick dates, and submit a test request with your own email. The reference page appears, and the request shows on the Overview.
- [ ] Reject that test request (it frees the dates).
- [ ] Team: invite a second address, then confirm the email link lands on *Set password* and the person sees only what their role allows.
- [ ] Channel Integrations: paste the Airbnb and Booking.com links (see [OWNER-GUIDE.md](OWNER-GUIDE.md)), press **Sync now**, and check the imported dates appear on the Availability Calendar.
- [ ] Create an export link, paste it into Airbnb and Booking.com, and confirm a test owner block appears there after their next refresh (often 1–3 hours; Booking.com can take longer).
- [ ] `curl -i https://<domain>/api/cron/sync-calendars` returns **401** without the secret.
- [ ] If Resend is configured: approve a guest draft and check it arrives.

### 5. Ongoing costs and limits to know

- **Supabase free plan:** small database limits, and projects may be **paused after about a week of low activity**, which would take the booking system offline until restored. Supabase Pro (around US$25/month; check supabase.com/pricing) avoids pausing and adds daily backups. Recommended once real bookings are taken.
- **Vercel Hobby** is for non-commercial use under Vercel's terms; a business site should be on Pro.
- **Resend** has a free tier suitable for owner alerts and a few guest emails a day.
- Back up regularly: Reports → CSV exports, plus Supabase backups on Pro.

### Rollback

The public site does not depend on the database. If something goes wrong, remove `DATABASE_URL` and redeploy: `/book` falls back to the email inquiry form, and the rest of the website keeps working. Data stays in Supabase.
