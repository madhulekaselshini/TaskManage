# TaskManage

TaskManage is a personal task management application built with Next.js, React, JavaScript, and Tailwind CSS. Supabase hosts the PostgreSQL database; Prisma is the server-side database client. Auth.js handles email/password authentication, and task operations use the signed-in user's database records. Supabase Auth and the Supabase JavaScript client are not used.

## Supabase database setup

Prerequisites: Node.js and a Supabase project.

1. Create a Supabase project and keep its database password private.
2. In the Supabase Dashboard, open **Connect** and copy both pooler URIs. Use the Transaction pooler (port `6543`) for app requests and the Session pooler (port `5432`) for Prisma migrations. Use the exact URIs supplied by Supabase.
3. From this directory, copy `.env.example` to `.env` and set `DATABASE_URL` to the Transaction pooler URI with `?pgbouncer=true`, and `DIRECT_URL` to the Session pooler URI. Percent-encode reserved characters in the password if needed. Never commit `.env` or expose either URL to browser code.
4. Generate a private Auth.js secret and add it as `AUTH_SECRET` in `.env`:

   ```powershell
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

   Keep the generated value private; do not commit it.
5. Install dependencies, validate the schema, and apply the checked-in migration:

   ```powershell
   npm install
   npm run db:validate
   npm run db:generate
   npm run db:migrate
   ```

6. Start the development server:

   ```powershell
   npm run dev
   ```

`db:migrate` requires the Supabase project to be available. It applies the checked-in migrations to the project's `public` schema using `DIRECT_URL` when set (or `DATABASE_URL` as a local fallback). `db:generate` writes the JavaScript Prisma Client into `node_modules/@prisma/client` for use by Next.js and standalone Node scripts.
Use `npm run db:migrate:dev -- --name <migration-name>` only when deliberately creating a new migration during development.

## Task email reminders

The existing CRON_SECRET-protected `/api/cron/task-reminders` endpoint emails the registered account address for active, unfinished tasks due the next local calendar day three times per day in each owner's saved time zone: morning (at or after 8:00 a.m.), afternoon (at or after 1:00 p.m.), and evening (at or after 6:00 p.m.). The five-minute GitHub Actions schedule normally delivers shortly after each window opens, and creating, rescheduling, reopening, unarchiving, or restoring a due-tomorrow task during an active window also sends that window's reminder email immediately. Completed, archived, deleted, and other non-active statuses are ineligible. Email and push reminders have separate delivery markers, so enabling email does not suppress push notifications.

For Gmail SMTP, enable 2-Step Verification and create a Google App Password. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` to the sending Gmail address, `SMTP_PASS` to the App Password, and `SMTP_FROM` to the desired sender address in `.env` and in the deployment environment. Also configure `CRON_SECRET` and `APP_URL` (the public TaskManage URL). The cron route also services Web Push and expects `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Never commit these credentials.

The GitHub workflow runs every five minutes and uses the user's time zone to determine when each of the 8:00 a.m., 1:00 p.m., and 6:00 p.m. reminders is due. The Vercel cron in `vercel.json` is a daily fallback at 02:30 UTC (08:00 in Asia/Kolkata), not a multi-window fallback for every time zone.

Apply the email-reminder database migration and regenerate Prisma Client before running or deploying:

```powershell
npm run db:migrate
npm run db:generate
```

To invoke the protected route locally, start the app and send a GET request with the configured bearer secret:

```powershell
Invoke-WebRequest -Method Get -Uri http://localhost:3000/api/cron/task-reminders -Headers @{ Authorization = "Bearer $env:CRON_SECRET" }
```

For a one-off live email test, use an eligible task ID and explicitly confirm that the script may send a real email:

```powershell
node scripts/send-task-email-reminder.js <task-id> --confirm-send
```

The scheduled job uses the same endpoint. A failed email delivery leaves the task eligible for a later scheduled run; successful email delivery is recorded independently per due date.

## Next.js scripts

The project also provides the standard Next.js `build`, `start`, and `lint` scripts.

## Recurring tasks

Tasks can be set to repeat daily, weekly, or monthly. When a recurring task is
marked complete, TaskManage keeps the completed task and creates its next
pending occurrence, calculated from its current due date. If it is completed late,
missed intervals are skipped so the next occurrence is after the completion date.
Recurring tasks need a due date. Apply the checked-in database migration with `npm run db:migrate`
before deploying this feature. Use the checkbox on a task to mark it complete;
the Undo action restores its prior status and removes its pending next occurrence.

## Deleted History

Deleting a task moves it out of the active task list and into Deleted History.
It can be restored for 24 hours from its deletion timestamp or permanently
deleted immediately. Expired tasks are hidden and cannot be restored; the
scheduled task-reminder job permanently removes expired task rows, even when
their owners do not open the app. Task activity logs are linked to their task
and are removed automatically when that task is permanently deleted. Logs for
active or recoverable tasks remain available.

## Calendar

The Calendar page displays tasks with due dates in a month grid. Use the month
controls to browse, and select **Today** to return to the current month. Tasks
without due dates are not placed on the calendar.

TaskManage detects the browser's IANA time zone on the first authenticated load
and saves it to the user's profile. UTC is used until that value is saved. Task
dates, overdue checks, recurrence, streaks, focus reports, quotes, and reminders
then use the saved time zone; locale-specific date formatting follows the browser.

## Focus Tracker

The Focus Tracker saves each user's preferred session duration and daily
sessions to the database. Choose 30, 50, or 60 minutes, or a custom duration
from 5 to 240 minutes. Sessions can be paused, resumed, or ended early. Mark a
finished session with its checkbox to include its actual focused time in the
daily total. Manual focus blocks use the preferred duration: check a block to
add that many minutes, or use **+** to add another block. Manual entries are
labeled **Manually Recorded** and can be unchecked to remove their time from
the total. Daily reports use the user's saved time zone and can be viewed by date.
Apply the checked-in migrations with `npm run db:migrate` before using this
feature.

The Focus Tracker also includes Weekly Work Insights. Its Monday-to-Sunday
chart combines completed timer sessions and manually recorded sessions without
double-counting, groups timer sessions by the user's saved time zone, and shows
the total, seven-day average, most productive day, and selected-day sessions.
Use **Previous** to browse earlier weeks and **This week** to return.

## Daily streaks

The Dashboard tracks current and best streaks when at least one task is completed
each day, using the user's saved time zone. Completion dates are tracked from the date
the streak migration is deployed; older completions are not backfilled.

## Appearance

Use the moon/sun button on the Dashboard to switch between light and night mode.
The selection is saved in the current browser.

## Quote of the day

The Dashboard displays one of five motivational quotes with its author. The
quotes rotate daily according to the user's saved calendar date.

## Recent activity

The Dashboard lists the 10 latest task actions: creation, updates, completion,
reopening, deletion, and recurring-task scheduling. Each entry shows how long
ago it happened (for example, “Completed 15 mins ago”). Activity tracking starts
when its database migration is deployed; earlier actions are not backfilled.

## Data export, backup, and restore

Open **Settings → Export, backup & restore** to download a CSV for one dataset,
an Excel workbook with separate Tasks, Completion Logs, Projects, Goals, and
Focus Sessions sheets, or a full JSON workspace backup. The JSON backup includes
workspace records and profile preferences, but never includes passwords,
browser push subscriptions, or AI Coach consent.

Restore validates the backup format, data fields, and relationships before
importing. It merges records and skips matching IDs rather than replacing
existing workspace records. Profile preferences in the backup are restored;
authentication, notification subscriptions, and Coach consent are not. Active
Focus sessions are restored as inactive finished records. JSON restore accepts
files up to 10 MB. Apply the checked-in migrations before deploying.

## Optional AI Productivity Coach

The Coach is available at **/coach** and is disabled by default. Configure
`OPENAI_API_KEY` on the server (and optionally `OPENAI_MODEL`) before enabling
it. Users must explicitly opt in, then click **Generate plan** before any
productivity context is sent to OpenAI. The request includes any optional text
the user enters, task titles and scheduling details, local date/time zone,
streak counts, today's completed Focus totals, and active project/goal names
and dates; it excludes credentials, email, completion notes, and push
subscriptions.

Plan generation is read-only. Proposed recurring tasks and schedule changes are
shown as previews and require a second confirmation before the app calls its
normal task API to apply them. Users can opt out at any time. Apply the AI Coach
consent migration before deploying this route.

## Browser push notifications

Task reminders and Focus session completion alerts have separate controls and can share one browser subscription. Browser push task reminders are checked every five minutes and sent after 8:30 a.m. in each user's saved time zone for unfinished tasks due the next day. If a user creates or changes an unfinished task to be due tomorrow during or after that window, the app sends the push reminder immediately. Email reminders are separate and are sent for the 8:00 a.m., 1:00 p.m., and 6:00 p.m. windows in the user's saved time zone.

Focus completion alerts and task reminders are checked by protected API endpoints every five minutes through the GitHub Actions workflow at `.github/workflows/focus-notifications.yml`. The focus worker processes up to ten due sessions per run; a large simultaneous backlog may take later runs to drain. Delivery is approximate: GitHub may delay or drop scheduled workflow runs during high load, and push services or devices can add further delay. A successful response from a push service means it accepted the notification; it does not prove that the browser or operating system displayed it. See [GitHub scheduled workflows](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule).

To enable reminders in production:

1. Generate VAPID keys from the `taskmanage` directory:

   ```powershell
   npx web-push generate-vapid-keys
   ```

2. In Vercel **Settings → Environment Variables** for Production, add:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — the generated public key, available to the browser
   - `VAPID_PUBLIC_KEY` — the same generated public key, available to the server
   - `VAPID_PRIVATE_KEY` — the generated private key; keep it secret
   - `VAPID_SUBJECT` — a contact such as `mailto:your-email@example.com`
   - `CRON_SECRET` — generate a private value with:

     ```powershell
     node -p "require('node:crypto').randomBytes(32).toString('hex')"
     ```

3. Before deploying the notification code, apply the database migration against the production database:

   ```powershell
   npm run db:migrate
   ```

   Run this from the `taskmanage` directory with `DIRECT_URL` set to the production Supabase Session Pooler URI. The deployed app should use the Supabase Transaction Pooler URI as `DATABASE_URL`. Keep both URIs and all notification secrets private.
4. Deploy the application to Vercel. The checked-in `vercel.json` provides a daily fallback check for task reminders; GitHub Actions performs the five-minute checks needed for user-local reminder times.
5. In the GitHub repository settings, add Actions secrets:
   - `FOCUS_NOTIFICATION_CRON_URL` — the deployed public URL ending in `/api/cron/focus-notifications` (for example `https://task-manage-q28r.vercel.app/api/cron/focus-notifications`)
   - `CRON_SECRET` — the same value configured in Vercel
   - `VERCEL_AUTOMATION_BYPASS_SECRET` — optional; only needed if `FOCUS_NOTIFICATION_CRON_URL` targets a deployment protected by Vercel Authentication

   Ensure Actions are enabled and this workflow is present on the repository's default branch. The workflow validates the API's JSON response, so a Vercel authentication page cannot produce a green run. Use **Actions → Focus session notifications → Run workflow** to verify access and configuration.
6. Redeploy after setting environment variables. Sign in and enable **Browser notifications** for task reminders and/or **Focus session notifications** on the dashboard. Allow notification permission when prompted.

Notifications require a supported browser, HTTPS, and user permission. Permission is requested only when the user turns a notification setting on. A denied permission must be changed in the browser's site settings. On iPhone or iPad, users must add the website to their Home Screen before enabling push notifications. The service worker displays alerts while the site is closed. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` must be available when Next.js builds the app. A notification marked sent means a push service accepted it, not that a device displayed it.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

TaskManage is deployed to Vercel from the `madhulekaselshini/TaskManage` GitHub repository.

- Set the Vercel project **Root Directory** to `taskmanage`.
- Add `DATABASE_URL` (Supabase Transaction Pooler URI with `pgbouncer=true`), `DIRECT_URL` (Session Pooler URI for migrations), and `AUTH_SECRET` as Production environment variables. Never commit or share their values.
- Use `npm run build` as the build command; it generates Prisma Client before building Next.js.
- After changing an environment variable, redeploy so the deployment uses the updated value.
- After deployment, verify registration, login, and task persistence.

Production site: <https://task-manage-q28r.vercel.app/>
