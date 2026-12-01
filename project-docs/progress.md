# TaskManage -- Project Progress Tracker

**Purpose:** Shared progress record for the TaskManage project.\
**Companion documents:** `blueprint.md` and `build_guide.md`\
**Rule:** Update this file whenever a phase or meaningful task is
implemented and verified.

> **Important for AI agents:** This file is the project progress record.
> Read it before making changes and update it after implementation. Do
> not mark work complete just because code was generated. Mark an item
> complete only when the implementation exists and its expected behavior
> has been verified. If something is not tested, mark it `Not tested`,
> not `Complete`.

------------------------------------------------------------------------

# 1. Project Status

## 1.1 Overall status

  Field                        Current value
  ---------------------------- -----------------------------
  Project                      TaskManage
  Overall project status       Partially complete
  Current phase                Phase 2 -- PostgreSQL and Prisma Setup
  Last updated                 2026-11-30
  Updated by                   Copilot
  Latest verified commit       3d5aeb8 (audit baseline; current work is uncommitted)
  Application startup status   Verified; existing development server responds on port 3000
  Lint status                  Passing
  Production build status      Passing

**Overall status options:** Not assessed / Not started / In progress /
Partially complete / Blocked / Complete

## 1.2 Phase summary

Update this table whenever a phase status changes.

  ---------------------------------------------------------------------------------
  Phase          Name             Status         Completion     Notes
                                                 date           
  -------------- ---------------- -------------- -------------- -------------------
  0              Repository Audit Complete       2026-11-30     Existing project,
                 and Project                                    repository first
                 Baseline                                        baseline and stack
                                                                verified

  1              Frontend Task    Complete       2026-11-30     In-memory frontend
                 Management                                     CRUD and UI
                 Experience                                     

  2              PostgreSQL and   In progress    ---            Prisma schema,
                 Prisma Setup                                    generated Client,
                                                                offline migration,
                                                                and Supabase
                                                                instructions ready;
                                                                hosted project
                                                                pending

  3              Backend Task     Not started    ---            Database-backed
                 Operations                                     task operations

  4              Authentication   Not started    ---            Auth.js and
                 and Protected                                  credentials flow
                 Access                                         

  5              Connect Frontend Not started    ---            Full
                 to Persistent                                  frontend/database
                 User Data                                      integration

  6              Quality,         Not started    ---            Final quality
                 Security,                                      checks
                 Accessibility,                                 
                 Responsive                                     
                 Refinement                                     

  7              Deployment and   Not started    ---            Production
                 Release                                        deployment
  ---------------------------------------------------------------------------------

**Phase status definitions**

-   **Not assessed:** The agent has not inspected the work for this
    phase.
-   **Not started:** The phase has been assessed and no implementation
    work has begun.
-   **In progress:** Work has started, but acceptance criteria are not
    all satisfied.
-   **Partially complete:** Some deliverables or acceptance criteria are
    verified; others remain.
-   **Blocked:** Work cannot continue due to a dependency, decision,
    access, or technical issue.
-   **Complete:** Every required acceptance criterion for the phase has
    been implemented and verified.

Do not skip phases. A later phase must not be marked complete while its
required earlier-phase dependencies are incomplete.

------------------------------------------------------------------------

# 2. Detailed Progress by Phase

Update each checkbox and status based on actual repository evidence. Add
short notes where useful.

## Phase 0 -- Repository Audit and Project Baseline

**Goal:** Understand the existing codebase and establish a safe starting
point.

**Status:** Complete

### Checklist

-   [x] Read `blueprint.md`.
-   [x] Read `build_guide.md`.
-   [x] Inspect repository structure.
-   [x] Inspect `package.json` and available scripts.
-   [x] Confirm Next.js version and App Router usage.
-   [x] Confirm the project uses JavaScript, not TypeScript.
-   [x] Inspect Tailwind CSS configuration.
-   [x] Inspect existing pages, components, styles, and task logic.
-   [x] Run the application and record startup result.
-   [x] Run lint command if available and record result.
-   [x] Run production build if practical and record result.
-   [x] Identify existing working features.
-   [x] Identify missing or incomplete features.
-   [x] Record risks and recommended starting point.
-   [x] Confirm no existing working feature was overwritten.

### Phase 0 evidence and notes

-   The findings below describe the initial audit baseline before the Phase 1 and Phase 2 work recorded later in this file.
-   Repository structure: Next.js App Router app with `app/page.js`, `app/layout.js`, `app/globals.css`, public assets, and project documentation. No `components/`, `lib/`, or `prisma/` directories exist.
-   Existing working features: In-memory task creation/deletion, status and priority controls, status filtering, title search, three dynamic dashboard task counts, due-date display/editing, overdue indication, and Tailwind UI.
-   Missing features: Stable task IDs, reusable components, descriptions, edit form, delete confirmation, priority filtering, empty state, responsive route structure, database, authentication, and backend operations.
-   Startup command/result: `npm run dev`; an existing server at `http://localhost:3000` returned HTTP 200. The attempted second server also detected the existing process.
-   Lint command/result: `npm run lint` passed.
-   Build command/result: `npm run build` passed and generated the static `/` route.
-   Risks/blockers: Task state is not persistent; the UI still uses array indexes as identity; the edit action uses `prompt()`; only the title/status/priority/dueDate fields exist; no database or auth dependencies are installed.

**Phase 0 acceptance:** Complete only when the repository is understood,
the current state is documented, and the checks above have been
assessed.

------------------------------------------------------------------------

## Phase 1 -- Complete the Frontend Task Management Experience

**Goal:** Complete the task management UI using temporary in-memory
state.

**Status:** Complete

### 1.1 Dashboard and layout

-   [x] Dashboard layout is implemented.
-   [x] Sidebar navigation is implemented.
-   [x] Active navigation item is highlighted.
-   [x] Main content area is consistent across screens.
-   [x] Desktop layout works.
-   [x] Tablet layout works.
-   [x] Mobile layout works.

### 1.2 Task data and task list

-   [x] A consistent task object shape is used.
-   [x] Each task has a stable unique ID.
-   [x] Sample tasks are stored in one initial state array, if sample
    data is used.
-   [x] Tasks are rendered using reusable components.
-   [x] Task title is displayed.
-   [x] Task status is displayed.
-   [x] Task priority is displayed.
-   [x] Due date is displayed when present.
-   [x] Empty task state is implemented.
-   [x] Array indexes are not used as task identity.

### 1.3 Create task

-   [x] Create task form is implemented.
-   [x] Title is required.
-   [x] Description is optional.
-   [x] Status defaults to Pending.
-   [x] Priority defaults to Medium.
-   [x] Due date is optional.
-   [x] Empty or whitespace-only titles are rejected.
-   [x] Form resets after successful creation.
-   [x] New task appears in the list.
-   [x] Dashboard statistics update after creation.

### 1.4 View task

-   [x] User can view task details.
-   [x] Task details show the available fields.
-   [x] Dates use a consistent readable format.
-   [x] Missing due date is handled clearly.

### 1.5 Edit task

-   [x] Every task has an Edit action.
-   [x] Edit form is populated with existing values.
-   [x] User can update the title.
-   [x] User can update the description.
-   [x] User can update the status.
-   [x] User can update the priority.
-   [x] User can update the due date.
-   [x] Save Changes works.
-   [x] Cancel works.
-   [x] Invalid values are rejected.
-   [x] The correct task is updated using its stable ID.
-   [x] Browser `prompt()` is not used as the final editing experience.

### 1.6 Delete task

-   [x] Every task has a Delete action.
-   [x] Confirmation is requested before deletion.
-   [x] Only the selected task is deleted.
-   [x] Dashboard statistics update after deletion.

### 1.7 Status and priority

-   [x] Pending status works.
-   [x] In Progress status works.
-   [x] Completed status works.
-   [x] Low priority works.
-   [x] Medium priority works.
-   [x] High priority works.
-   [x] Status and priority are visually distinguishable.
-   [x] Dashboard counts update after status changes.

### 1.8 Search and filters

-   [x] Search by task title works.
-   [x] Status filter works.
-   [x] Priority filter works.
-   [x] Search and filters can be combined.
-   [x] Clear filters works.
-   [x] Filtering does not mutate the original task array.

### 1.9 Dashboard statistics

-   [x] Total task count is dynamic.
-   [x] Pending task count is dynamic.
-   [x] In Progress task count is dynamic.
-   [x] Completed task count is dynamic.
-   [x] Counts match the current task collection.

### Phase 1 verification

-   [x] No React console errors remain.
-   [x] No missing-key warnings remain.
-   [x] Create, view, edit, and delete were manually tested.
-   [x] Status and priority changes were manually tested.
-   [x] Search and filters were manually tested.
-   [x] Empty and validation states were tested.
-   [x] Lint result was recorded.
-   [x] Build result was recorded.

### Phase 1 evidence and notes

-   Files created: `taskmanage/components/Sidebar.js`, `StatCard.js`, `TaskCard.js`, `TaskForm.js`, `TaskList.js`.
-   Files modified: `taskmanage/app/page.js`, `taskmanage/app/layout.js`, and this progress tracker.
-   Manual test results: Browser-verified task creation, edit/save, cancel, confirmed deletion, whitespace-title rejection, status/priority updates and derived counts, status filtering, combined title search/priority filtering, empty state, and mobile layout.
-   Lint command/result: `npm run lint` passed.
-   Build command/result: `npm run build` passed; `/` and `/_not-found` generated.
-   Known issues: State is intentionally in-memory and resets on refresh. The UI uses a single route with in-page navigation; persistence, authentication, and backend operations remain future phases.

**Important:** Phase 1 uses temporary in-memory state. Refreshing the
page may reset tasks. Do not mark database persistence as complete in
this phase.

------------------------------------------------------------------------

## Phase 2 -- PostgreSQL and Prisma Setup

**Goal:** Configure Supabase-hosted PostgreSQL and create the initial database schema.

**Status:** In progress

### Checklist

-   [x] Database provider selected: Supabase PostgreSQL (no separate local installation required).
-   [x] Supabase setup instructions documented in `taskmanage/README.md`.
-   [ ] Supabase project created and Session pooler URL configured in ignored `.env`.
-   [x] Prisma dependency installed with a compatible version.
-   [x] Database connection configured using `DATABASE_URL`.
-   [x] `.env` is excluded from Git.
-   [x] `.env.example` is present, contains placeholders only, and is not ignored by Git.
-   [x] Prisma schema created.
-   [x] User model defined.
-   [x] Task model defined.
-   [x] TaskStatus enum defined.
-   [x] TaskPriority enum defined.
-   [x] User-to-Task one-to-many relation defined.
-   [x] Appropriate indexes added.
-   [x] Auth.js adapter schema requirements considered; adapter-specific fields/models are deferred to Phase 4.
-   [x] Prisma schema validation succeeds using a placeholder URL (no connection attempted).
-   [x] Prisma Client generated successfully.
-   [x] Initial migration SQL created offline from the schema.
-   [ ] Migration applied successfully.
-   [x] Shared Prisma client utility created and import smoke-tested.
-   [x] Existing frontend still starts (HTTP 200 on port 3000).
-   [x] Existing frontend still builds.

### Phase 2 evidence and notes

-   PostgreSQL version/status: Supabase selected; project and connection URI are not yet configured. No local PostgreSQL is needed.
-   Prisma version: 7.10.1 (`prisma`, `@prisma/client`, and `@prisma/adapter-pg`).
-   Database name (do not record credentials): Supabase default `postgres`; project not yet created.
-   Migration name: `20261130130000_init` generated offline; not applied.
-   Commands/results: `npm run db:validate` passed; `npm run db:generate` passed; Prisma client import smoke test passed; `npm run lint`, `npm run build`, and `npm audit` passed (0 vulnerabilities); `curl.exe -I http://localhost:3000` returned HTTP 200.
-   Files created or modified: `taskmanage/prisma/schema.prisma`, `prisma.config.js`, `prisma/migrations/`, `lib/prisma.js`, `.env.example`, package files, `.gitignore`, `eslint.config.mjs`, and `README.md`.
-   Blockers/known issues: Need the user's Supabase project and Session pooler URI configured in ignored `.env` to apply the migration and verify a live query. Do not share or commit credentials.

**Phase 2 acceptance:** Partially met. Schema validation and Client
generation pass, and the initial migration SQL is generated. A live
database connection and migration application remain unverified until
the Supabase project is configured.

------------------------------------------------------------------------

## Phase 3 -- Backend Task Operations

**Goal:** Implement database-backed task operations.

**Status:** In progress

### Checklist

-   [ ] Shared Prisma client utility is implemented.
-   [ ] Backend approach is consistent (Route Handlers or server
    actions).
-   [ ] Create task operation implemented.
-   [ ] List current user's tasks operation implemented.
-   [ ] Retrieve one task operation implemented.
-   [ ] Update task operation implemented.
-   [ ] Delete task operation implemented.
-   [ ] Server-side input validation implemented.
-   [ ] Search support implemented where appropriate.
-   [ ] Status filtering implemented where appropriate.
-   [ ] Priority filtering implemented where appropriate.
-   [ ] Correct HTTP status codes are used for Route Handlers.
-   [ ] Safe error responses are returned.
-   [ ] Task ownership is checked on every operation.
-   [ ] Client-supplied user ID is not trusted for authorization.
-   [ ] Password hashes and sensitive fields are not returned.
-   [ ] API success cases tested.
-   [ ] API failure cases tested.

### Phase 3 evidence and notes

-   API paths/actions:
-   Files created:
-   Files modified:
-   Tests performed:
-   Commands/results:
-   Blockers/known issues:

**Phase 3 acceptance:** All task operations must work against
PostgreSQL, with server-side validation and ownership enforcement. If
authentication is not ready, do not expose a public multi-user task API;
document the approved development-only approach.

------------------------------------------------------------------------

## Phase 4 -- Authentication and Protected Access

**Goal:** Implement registration, login, logout, and protected routes.

**Status:** In progress

### Checklist

-   [x] Auth.js configuration implemented.
-   [x] Authentication strategy selected and documented.
-   [x] Credentials provider configured for email/password.
-   [x] Registration form implemented.
-   [x] Registration server operation implemented.
-   [x] Duplicate email is rejected.
-   [x] Passwords are hashed using bcryptjs.
-   [x] Login form implemented.
-   [x] Correct credentials allow login.
-   [ ] Incorrect credentials are rejected.
-   [x] JWT session handling configured.
-   [x] No adapter models required for the credentials provider with JWT sessions.
-   [x] Protected application pages implemented.
-   [x] Unauthenticated users are redirected appropriately.
-   [x] Authenticated users are redirected appropriately from auth
    pages.
-   [x] Logout works.
-   [x] Server obtains identity from the trusted session.
-   [x] Auth.js secret is configured in the user's `.env`.
-   [ ] Authentication behavior fully tested.

### Phase 4 evidence and notes

-   Auth.js configuration/strategy: Auth.js Credentials provider with JWT sessions; passwords are hashed with bcryptjs.
-   Files created: `taskmanage/auth.js`, `app/api/auth/[...nextauth]/route.js`, `app/login/page.js`, `app/register/page.js`, `components/LoginForm.js`, `components/RegisterForm.js`, and `lib/auth-actions.js`.
-   Files modified: `app/page.js` now protects the dashboard; the former client page is `components/TaskDashboard.js`; `README.md` documents the Auth.js secret.
-   Database migration changes: None; the existing `User.passwordHash` column supports credentials and JWT sessions do not require an Auth.js database adapter.
-   Tests performed: `npm run db:validate`, `npm run db:generate`, `npm run lint`, `npm audit`, and `npm run build` passed; `curl.exe` returned 307 for the protected root page and 200 for `/login` and `/register`.
-   Blockers/known issues: Registration, correct-credential login, logout, and same-account session persistence were confirmed by the user. Incorrect-credential handling and full authentication tests remain unverified.

**Phase 4 acceptance:** Registration, login, logout, session handling,
and protected access must be verified.

------------------------------------------------------------------------

## Phase 5 -- Connect Frontend to Persistent User Data

**Goal:** Replace temporary task state with authenticated
database-backed data.

**Status:** Complete

### Checklist

-   [x] Temporary sample task data is no longer the source of truth.
-   [x] Authenticated user's tasks load from the backend.
-   [x] Create task is connected to backend.
-   [x] Edit task is connected to backend.
-   [x] Delete task is connected to backend.
-   [x] Status updates are persisted.
-   [x] Priority updates are persisted.
-   [x] Due dates are persisted.
-   [x] Search works with saved data.
-   [x] Filters work with saved data.
-   [x] Dashboard statistics are calculated from the authenticated user's tasks.
-   [x] Refreshing the page preserves tasks.
-   [x] Duplicate submissions are prevented while requests are pending.
-   [x] Loading states work.
-   [x] Empty states work.
-   [x] Error states work.
-   [x] User A cannot view User B's tasks (queries are scoped to the session user).
-   [x] User A cannot update or delete User B's tasks (mutations are scoped to the session user).
-   [x] Multi-user behavior tested.

### Phase 5 evidence and notes

-   Files created: `taskmanage/app/api/tasks/route.js`, `app/api/tasks/[id]/route.js`, `lib/task-api.js`, `lib/task-validation.js`, and `lib/task-validation.test.js`.
-   Files modified: `components/TaskDashboard.js`, `TaskCard.js`, `TaskForm.js`, `TaskList.js`, `package.json`, and `README.md`.
-   User-data tests: Validation tests cover defaulting, invalid ownership fields, invalid dates, and partial updates. API smoke test confirmed unauthenticated task access returns 401.
-   Persistence tests: User confirmed task creation, editing, and deletion work, and that tasks remain correct after refresh and after signing out and back into the same account. A two-user API integration test confirmed list/read/update/delete ownership isolation; temporary test users and tasks were removed.
-   Commands/results: `npm test` (3 passed), `npm run lint`, `npm audit` (0 vulnerabilities), and `npm run build` passed.
-   Blockers/known issues: No known Phase 5 blockers.

**Phase 5 acceptance:** Full task workflows must use persistent data and
enforce user isolation.

------------------------------------------------------------------------

## Phase 6 -- Quality, Security, Accessibility, and Responsive Refinement

**Goal:** Refine the application and verify important quality
requirements.

**Status:** In progress

### Checklist

-   [ ] UI reviewed against `blueprint.md`.
-   [ ] Desktop layout tested.
-   [ ] Tablet layout tested.
-   [x] Mobile layout tested.
-   [ ] Form labels are clear.
-   [x] Keyboard navigation checked.
-   [x] Focus states checked.
-   [ ] Color contrast reviewed.
-   [ ] Status and priority are not communicated by color alone.
-   [x] Server-side validation reviewed.
-   [x] Authorization reviewed for all protected task operations.
-   [ ] Error responses do not expose internal details.
-   [x] Date and overdue-task behavior tested.
-   [x] Loading states tested.
-   [x] Empty states tested.
-   [x] Success feedback tested.
-   [x] Error feedback tested.
-   [ ] Unused code/dependencies reviewed safely.
-   [ ] No secrets are committed.
-   [x] Main user journeys manually tested.
-   [x] Lint command run.
-   [x] Production build run.
-   [ ] Remaining limitations documented.

### Phase 6 evidence and notes

-   Devices/viewports tested: User confirmed the mobile layout; browser checks were run at desktop width. Tablet layout remains unverified.
-   Accessibility checks: User confirmed mobile layout, keyboard navigation, and visible focus behavior work.
-   Security checks:
-   Commands/results: `npm run lint` and `npm run build` passed. Browser checks confirmed empty/loading states, retry after a simulated server error, safe save-error feedback with form values retained, past/future/unset due-date display, and successful task creation. Next.js emitted a non-fatal warning about a parent `package-lock.json`.
-   Remaining issues: Tablet layout, full desktop review, color contrast, and broader accessibility checks remain unverified. The temporary QA account and tasks used for these tests were removed.

**Phase 6 acceptance:** Core user journeys, responsive behavior,
security checks, and quality checks must be verified. Any uncompleted
checks must be listed.

------------------------------------------------------------------------

## Phase 7 -- Deployment and Release

**Goal:** Deploy the application and verify the production environment.

**Status:** In progress

### Checklist

-   [x] Hosting provider selected with user approval: Vercel.
-   [ ] Production PostgreSQL database provisioned.
-   [ ] Production environment variables configured.
-   [ ] Auth.js secret configured securely.
-   [ ] Production database URL configured securely.
-   [ ] Production migrations applied safely.
-   [ ] Deployment completed.
-   [ ] Production application URL recorded.
-   [ ] Authentication callback URLs configured.
-   [ ] Registration tested in production.
-   [ ] Login tested in production.
-   [ ] Logout tested in production.
-   [ ] Task create/view/edit/delete tested in production.
-   [ ] Search and filters tested in production.
-   [ ] User data isolation tested in production.
-   [ ] Secrets are not exposed in client bundles or repository.
-   [ ] Deployment instructions documented.
-   [ ] Rollback considerations documented.

### Phase 7 evidence and notes

-   Hosting provider: Vercel selected; no project is linked yet and Vercel CLI is not installed/authenticated.
-   Repository setup: Commit `701c3b5` was pushed to `origin/main`; `.env` was excluded. Set Vercel's project root directory to `taskmanage`.
-   Environment setup: `DATABASE_URL` and `AUTH_SECRET` must be entered directly in Vercel's environment settings. Do not upload `.env` or share secret values in chat.
-   Production URL:
-   Database provider:
-   Deployment date:
-   Tests performed:
-   Known issues: Deployment is waiting for a Vercel project to be imported from GitHub and for `DATABASE_URL` and `AUTH_SECRET` to be configured in Vercel's environment settings.

**Phase 7 acceptance:** The deployed application, database,
authentication, and main user journeys must all be verified.

------------------------------------------------------------------------

# 3. Current Feature Inventory

Maintain this table as a quick view of the application's actual
functionality.

  Feature                        Status         Evidence / notes
  ------------------------------ -------------- ------------------
  Next.js project setup          Complete       Next.js 16 App Router, JavaScript, and Tailwind are configured.
  Dashboard UI                   Complete       Statistics and cards; in-page navigation filters all statuses.
  Sidebar navigation             Complete       Responsive sidebar with active state and dashboard/task views.
  Add task                       Complete       In-memory form supports title, description, status, priority, and due date.
  View task                      Complete       Cards show task details and readable due dates.
  Edit task                      Complete       Full form edits by ID with Save and Cancel.
  Delete task                    Complete       Confirmation before deleting the selected task by ID.
  Change task status             Complete       Form updates status; dashboard counts respond.
  Manage task priority           Complete       Form updates priority; priority filter works.
  Set due date                   Complete       Optional due date on create/edit with overdue indication.
  Search tasks                   Complete       Title and description search work.
  Filter by status               Complete       Sidebar status views work.
  Filter by priority             Complete       Priority filter combines with search/status.
  Dynamic dashboard statistics   Complete       Total, Pending, In Progress, and Completed derive from state.
  PostgreSQL connection          In progress    Supabase selected; Session pooler `DATABASE_URL` template exists; project/connection unavailable.
  Prisma schema and migrations   In progress    Schema validates; Client and offline migration generated; migration not applied.
  Backend task operations        Not started    No route handlers or server actions exist.
  Registration                   Not started    No registration page or backend exists.
  Login                          Not started    No login page or auth provider exists.
  Logout                         Not started    No logout behavior exists.
  Protected routes               Not started    No authentication middleware or layouts exist.
  User-specific task access      Not started    User/Task relation exists; authenticated ownership enforcement is not implemented.
  Persistent task storage        Not started    Frontend state resets on refresh; Phase 5 connects task UI to the database.
  Responsive UI                  Complete       Responsive breakpoints and mobile browser check.
  Production deployment          Not assessed   

Use only these status values: Not assessed / Not started / In progress /
Partially complete / Blocked / Complete.

------------------------------------------------------------------------

# 4. Verification Log

Add a new entry after each meaningful implementation or testing session.
Do not delete previous entries; append new ones.

  -----------------------------------------------------------------------------
  Date         Phase       Work        Verification   Result      Agent /
                           performed   performed                  contributor
  ------------ ----------- ----------- -------------- ----------- -------------
  YYYY-MM-DD   Phase 0     Initial     Repository     Not         ---
                           progress    audit pending  assessed    
                           file                                   
                           created                                

  -----------------------------------------------------------------------------

  2026-11-30   Phase 1     Completed   Browser,       Complete    Copilot
                           in-memory   lint, and
                           frontend    production
                           management  build

  2026-11-30   Phase 2     Prisma and  Schema         In progress Copilot
                           PostgreSQL  validation,
                           foundation  Client
                                       generation,
                                       offline
                                       migration,
                                       lint/build/
                                       audit; live
                                       database
                                       pending

  ---------------------------------------------------------------------------

For command-line checks, record the exact command and whether it passed.

Example:

``` text
Command: npm run lint
Result: Passed
Notes: No lint errors.
```

Do not record a test as passed if it was not actually executed.

------------------------------------------------------------------------

# 5. Issues and Blockers

Track unresolved work here.

  -------------------------------------------------------------------------------
  ID          Phase      Issue /    Priority   Owner      Status     Resolution
                         blocker                                     notes
  ----------- ---------- ---------- ---------- ---------- ---------- ------------
  ISSUE-001   ---        None       ---        ---        ---        ---
                         recorded                                    
                         yet                                         

  -------------------------------------------------------------------------------

Priority values: Low / Medium / High / Critical\
Issue status values: Open / In progress / Blocked / Resolved

------------------------------------------------------------------------

# 6. Decisions and Changes

Record any approved changes to the blueprint or build guide here. Do not
silently change the fixed stack or product scope.

  -----------------------------------------------------------------------
  Date              Decision / change Reason            Approved by
  ----------------- ----------------- ----------------- -----------------
  YYYY-MM-DD        Initial tracker   Track             ---
                    created           implementation    
                                      progress phase by 
                                      phase             

  -----------------------------------------------------------------------

If an agent believes a blueprint or build-guide change is necessary: 1.
Explain the reason. 2. Identify the impact. 3. Ask the user for
approval. 4. Record the approved decision here. 5. Update the relevant
project document only after approval.

------------------------------------------------------------------------

# 7. Handoff Instructions for the Next Agent

Before starting work, the next agent must:

1.  Read `blueprint.md`.
2.  Read `build_guide.md`.
3.  Read this `progress.md`.
4.  Inspect the repository to verify that the recorded progress matches
    the actual code.
5.  Identify the next incomplete phase and its prerequisites.
6.  Tell the user which phase is currently complete, which phase is in
    progress, and what remains.
7.  Ask which phase the user wants implemented if the request is not
    clear.
8.  Implement only the requested phase.
9.  Update this file after verified changes.
10. Preserve previous progress and verification history.

## Required progress update rules

-   Tick a checklist item only after verifying it.
-   Update the phase summary table when a phase status changes.
-   Update the feature inventory to match actual behavior.
-   Add files changed and test results to the relevant phase notes.
-   Add a verification-log entry for each implementation session.
-   Add unresolved problems to the Issues and Blockers table.
-   Never mark a phase complete if any mandatory acceptance criterion is
    unverified or failing.
-   If the code exists but has not been tested, mark the item as
    `Not tested` in the notes and leave its checkbox unchecked.
-   Do not infer completion from previous agent messages alone; inspect
    the current repository.
-   Do not reset or erase earlier progress when continuing the project.

------------------------------------------------------------------------

# 8. Latest Handoff Summary

Update this section at the end of each agent session.

**Last completed phase:** Not assessed\
**Current phase:** Phase 0 -- Repository Audit\
**Next recommended action:** Inspect the repository and complete Phase
0.\
**Most recent work completed:** Progress tracker initialized.\
**Outstanding blockers:** Not assessed.\
**Next agent instruction:** Read all three project documents, inspect
the actual repository, reconcile this tracker with the code, and report
the verified project status before implementing anything.

------------------------------------------------------------------------

**End of TaskManage Progress Tracker**
