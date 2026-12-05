# TaskManage

TaskManage is a personal task management application built with Next.js, React, JavaScript, and Tailwind CSS. Supabase hosts the PostgreSQL database; Prisma is the server-side database client. Auth.js handles email/password authentication, and task operations use the signed-in user's database records. Supabase Auth and the Supabase JavaScript client are not used.

## Supabase database setup

Prerequisites: Node.js and a Supabase project.

1. Create a Supabase project and keep its database password private.
2. In the Supabase Dashboard, open **Connect**, select **Session pooler**, and copy its connection URI. Use the URI from the dashboard rather than composing one manually. The session pooler works for local development and Prisma migrations; do not use the transaction pooler for this setup.
3. From this directory, copy `.env.example` to `.env` and replace `DATABASE_URL` with the complete Session pooler URI. Percent-encode reserved characters in the password if needed. Never commit `.env` or expose this URL to browser code.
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

`db:migrate` requires the Supabase project to be available. It applies the checked-in migrations to the project's `public` schema. The generated Prisma Client is written to the ignored `generated/prisma` directory.
Use `npm run db:migrate:dev -- --name <migration-name>` only when deliberately creating a new migration during development.

## Next.js scripts

The project also provides the standard Next.js `build`, `start`, and `lint` scripts.

## Recurring tasks

Tasks can be set to repeat daily, weekly, or monthly. When a recurring task is
marked complete, TaskManage keeps the completed task and creates its next
pending occurrence, due one interval after the completion date. Recurring tasks
need a due date. Apply the checked-in database migration with `npm run db:migrate`
before deploying this feature. Use the checkbox on a task to mark it complete;
the Undo action restores its prior status and removes its pending next occurrence.

## Calendar

The Calendar page displays tasks with due dates in a month grid. Use the month
controls to browse, and select **Today** to return to the current month. Tasks
without due dates are not placed on the calendar.

## Focus Tracker

The Focus Tracker saves each user's preferred session duration and daily
sessions to the database. Choose 30, 50, or 60 minutes, or a custom duration
from 5 to 240 minutes. Sessions can be paused, resumed, or ended early. Mark a
finished session with its checkbox to include its actual focused time in the
daily total. Manual focus blocks use the preferred duration: check a block to
add that many minutes, or use **+** to add another block. Manual entries are
labeled **Manually Recorded** and can be unchecked to remove their time from
the total. Daily reports use India Standard Time and can be viewed by date.
Apply the checked-in migrations with `npm run db:migrate` before using this
feature.

The Focus Tracker also includes Weekly Work Insights. Its Monday-to-Sunday
chart combines completed timer sessions and manually recorded sessions without
double-counting, groups timer sessions by the browser's local date, and shows
the total, seven-day average, most productive day, and selected-day sessions.
Use **Previous** to browse earlier weeks and **This week** to return.

## Daily streaks

The Dashboard tracks current and best streaks when at least one task is completed
each day, using India Standard Time. Completion dates are tracked from the date
the streak migration is deployed; older completions are not backfilled.

## Appearance

Use the moon/sun button on the Dashboard to switch between light and night mode.
The selection is saved in the current browser.

## Quote of the day

The Dashboard displays one of five motivational quotes with its author. The
quotes rotate daily according to the browser's local calendar date.

## Recent activity

The Dashboard lists the 10 latest task actions: creation, updates, completion,
reopening, deletion, and recurring-task scheduling. Each entry shows how long
ago it happened (for example, “Completed 15 mins ago”). Activity tracking starts
when its database migration is deployed; earlier actions are not backfilled.

## Browser push reminders

Users can enable browser push notifications from the dashboard. The scheduled Vercel function targets 9:00 a.m. India Standard Time (IST) each day and notifies subscribed browsers about unfinished tasks due the next day. On Vercel Hobby, the actual run may be delayed within the scheduled hour. If a user creates or changes an unfinished task to be due tomorrow during or after the reminder window, the app sends that reminder immediately instead. Email, a custom sending domain, and Resend are not required.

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

3. Before deploying the reminder code, apply the database migration against the production database:

   ```powershell
   npm run db:migrate
   ```

   Run this from the `taskmanage` directory with `DATABASE_URL` set to the production Supabase Session Pooler URI. Keep the URI and all reminder secrets private.
4. Deploy the application to Vercel. The checked-in `vercel.json` schedules the protected reminder endpoint daily at 03:30 UTC (targeting 9:00 a.m. IST).
5. Redeploy after setting environment variables. Sign in, turn on **Browser notifications** on the dashboard, and allow notification permission when prompted. Create or edit an unfinished task with a due date.

Notifications require a supported browser and user permission. On iPhone or iPad, users must add the website to their Home Screen before enabling push notifications. The app uses its service worker to display notifications while the site is closed. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` must be available when Next.js builds the app.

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
- Add `DATABASE_URL` (Supabase Session Pooler URI) and `AUTH_SECRET` as Production environment variables. Never commit or share their values.
- Use `npm run build` as the build command; it generates Prisma Client before building Next.js.
- After changing an environment variable, redeploy so the deployment uses the updated value.
- After deployment, verify registration, login, and task persistence.

Production site: <https://task-manage-q28r-git-main-madhulekaselshini.vercel.app/>
