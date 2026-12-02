# TaskManage

TaskManage is a personal task management application built with Next.js, React, JavaScript, and Tailwind CSS. Supabase hosts the PostgreSQL database; Prisma is the server-side database client. Auth.js handles email/password authentication, and task operations use the signed-in user's database records. Supabase Auth and the Supabase JavaScript client are not used.

## Supabase database setup

Prerequisites: Node.js and a Supabase project.

1. Create a Supabase project and keep its database password private.
2. In the Supabase Dashboard, open **Connect**, select **Session pooler**, and copy its connection URI. Use the URI from the dashboard rather than composing one manually. The session pooler works for local development and Prisma migrations; do not use the transaction pooler for this setup.
3. From this directory, copy `.env.example` to `.env` and replace `DATABASE_URL` with the complete Session pooler URI. Percent-encode reserved characters in the password if needed. Never commit `.env` or expose this URL to browser code.
4. Generate a private Auth.js secret and add it as `AUTH_SECRET` in `.env`:

   ```powershell
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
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

`db:migrate` requires the Supabase project to be available. It applies the existing initial migration to the project's `public` schema. The generated Prisma Client is written to the ignored `generated/prisma` directory.
Use `npm run db:migrate:dev -- --name <migration-name>` only when deliberately creating a new migration during development.

## Next.js scripts

The project also provides the standard Next.js `build`, `start`, and `lint` scripts.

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
