# TaskManage -- Build Guide

**Purpose:** Step-by-step implementation instructions for AI coding
agents such as GitHub Copilot, Gemini, or other repository-aware coding
assistants.\
**Companion document:** `blueprint.md`\
**Project approach:** Implement one phase at a time, verify it, and wait
for approval before starting the next phase.

------------------------------------------------------------------------

# 1. Instructions for the Coding Agent

You are implementing **TaskManage**, a full-stack personal task
management application. Treat `blueprint.md` as the product and
architecture source of truth, and this file as the implementation
sequence.

## 1.1 Mandatory working rules

1.  **Inspect before changing.** Read `blueprint.md`, inspect the
    existing repository, and understand the current implementation
    before editing files.
2.  **Preserve existing work.** Do not replace the project with a fresh
    scaffold. Do not remove working features or rewrite files
    unnecessarily.
3.  **Use the fixed stack only:**
    -   Next.js App Router
    -   JavaScript (not TypeScript)
    -   React
    -   Tailwind CSS
    -   PostgreSQL
    -   Prisma ORM
    -   Auth.js
    -   bcryptjs for password hashing
    -   Git/GitHub
    -   Postman for API testing when applicable
4.  Do not add Express.js or a separate backend server. Use Next.js
    server functionality and Route Handlers where appropriate.
5.  **Implement only the phase explicitly requested.** Do not silently
    continue into later phases.
6.  Before implementation, explain briefly what the phase will change
    and identify any assumptions or risks.
7.  Make small, logically grouped changes. Keep components reusable and
    code readable.
8.  Use JavaScript and the existing project conventions. Do not convert
    the project to TypeScript.
9.  Do not hardcode production data or pretend browser state is
    persistent. Use PostgreSQL for permanent data once database
    integration is implemented.
10. Validate all important input on the server. Client-side validation
    is for user experience, not a security boundary.
11. Enforce authentication and task ownership on the server. A user must
    never read, update, or delete another user's tasks.
12. Do not expose secrets, database credentials, password hashes, or
    private environment values to the browser or source control.
13. Do not install unnecessary packages. Explain why a new dependency is
    needed before adding it.
14. Run relevant checks after changes: lint, build, and focused manual
    tests where possible. Report commands and actual outcomes. Never
    claim a test passed unless it was run.
15. If a requirement is unclear, ask one focused question rather than
    inventing a product decision.
16. If blocked by missing credentials or external services, implement
    only what can be safely completed and explain the exact setup
    needed.
17. Do not mark a phase complete merely because code was written. Use
    the phase acceptance checklist.
18. At the end of each phase, provide a concise report with:
    -   What was implemented
    -   Files created or modified
    -   Dependencies added, if any
    -   Commands/checks run and their actual results
    -   Manual testing steps
    -   Known issues or remaining work
    -   Whether the phase acceptance criteria are satisfied
19. Stop after the requested phase and wait for the user's confirmation
    before moving to the next phase.

## 1.2 Handling existing project progress

The repository may already contain a partially implemented dashboard and
task interactions.

Before Phase 1: - Inspect `package.json`, `app/`, `components/`, `lib/`,
and existing styles. - Identify the current routes and working
features. - Run the project if possible and inspect the current UI. -
Compare existing behavior with the Phase 1 requirements. - Reuse working
code and fill gaps; do not duplicate existing features. - Do not assume
a feature works just because a corresponding function exists. Verify it.

If the user provides a current phase or completion status, use it as the
starting point. Otherwise, determine the starting point from the
repository and report evidence-based findings separately.

## 1.3 How to request a phase

The user may say: - `Implement Phase 1` - `Continue with Phase 2` -
`Review Phase 3` - `Fix the issue in Phase 4`

For an implementation request, perform only that phase. If a
prerequisite phase is incomplete, explain what is missing and ask
whether the user wants to complete that prerequisite first. Do not skip
prerequisites silently.

------------------------------------------------------------------------

# 2. Fixed Product and Technical Decisions

## 2.1 Product scope

TaskManage is an individual task management application. Each registered
user manages their own tasks.

Initial-release features: - Registration, login, and logout - Dashboard
and task statistics - Create, view, edit, and delete tasks - Task
status: Pending, In Progress, Completed - Task priority: Low, Medium,
High - Optional due dates and descriptions - Search and filtering -
Responsive layout - Persistent user-specific data in PostgreSQL

Future features are out of scope unless the user explicitly requests
them: - Team workspaces and assigning tasks to other users - Comments
and attachments - Real-time collaboration - Automated reminders and push
notifications - Advanced roles and permissions

## 2.2 Technology stack

  Area               Fixed choice
  ------------------ --------------------
  Framework          Next.js App Router
  UI                 React
  Language           JavaScript
  Styling            Tailwind CSS
  Database           PostgreSQL
  ORM                Prisma
  Authentication     Auth.js
  Password hashing   bcryptjs
  Version control    Git and GitHub
  API testing        Postman

Use the versions compatible with the existing repository and current
Next.js/Prisma/Auth.js APIs. Do not blindly copy outdated setup commands
from tutorials. Check installed versions and official package guidance
when needed.

## 2.3 Core data rules

Task status values: - `PENDING` - `IN_PROGRESS` - `COMPLETED`

Task priority values: - `LOW` - `MEDIUM` - `HIGH`

Each task belongs to exactly one user. The server must scope every task
operation to the authenticated user's ID.

The initial conceptual models are:

**User** - `id` - `name` - `email` (unique) - `passwordHash` (for
credentials-based authentication) - `createdAt` - `updatedAt` - relation
to tasks

**Task** - `id` - `title` (required) - `description` (optional) -
`status` (default `PENDING`) - `priority` (default `MEDIUM`) - `dueDate`
(optional) - `createdAt` - `updatedAt` - `userId` (required owner
relation)

Auth.js may require additional adapter models such as Account, Session,
or VerificationToken depending on the selected authentication strategy.
Integrate these deliberately without losing the application's
User-to-Task relationship. Do not assume the simplified conceptual
schema is a complete Auth.js adapter schema.

------------------------------------------------------------------------

# 3. Phase-by-Phase Implementation Plan

## Phase 0 -- Repository Audit and Project Baseline

**Goal:** Understand the existing codebase and establish a safe starting
point.

### Agent tasks

1.  Read `blueprint.md` and this build guide.
2.  Inspect the repository structure and `package.json`.
3.  Identify the Next.js version, router setup, JavaScript/TypeScript
    choice, Tailwind setup, and available scripts.
4.  Inspect current pages, components, styles, state management, and
    task functionality.
5.  Run the application and existing lint/build commands if available.
6.  Record which features already work and which are incomplete.
7.  Identify inconsistencies between the current code and the blueprint.
8.  Do not make broad code changes during the audit. Make only a minimal
    safe fix if the user explicitly asks.

### Deliverables

-   Short repository structure summary.
-   Existing feature inventory.
-   Commands run and results.
-   Gaps and risks.
-   Recommended starting phase.

### Acceptance checklist

-   [ ] Existing project structure is understood.
-   [ ] Existing working features are identified.
-   [ ] Application startup status is known.
-   [ ] Lint/build status is known where scripts exist.
-   [ ] No existing feature has been overwritten.

**Stop after the audit and report findings.**

------------------------------------------------------------------------

## Phase 1 -- Complete the Frontend Task Management Experience

**Goal:** Finish the core task management interface using temporary
in-memory state. Database persistence is not part of this phase.

### 1.1 Dashboard and application layout

-   Refine the existing TaskManage dashboard.
-   Add a consistent application shell with sidebar and main content.
-   Provide navigation for Dashboard, My Tasks, Pending, In Progress,
    Completed, and Account placeholder if needed.
-   Highlight the active navigation item.
-   Ensure the layout works on desktop, tablet, and mobile.
-   Reuse the existing design where it is already working.

### 1.2 Task data and task list

Use one consistent task object shape throughout the frontend:

``` js
{
  id: "temporary-unique-id",
  title: "Complete React learning",
  description: "",
  status: "PENDING",
  priority: "MEDIUM",
  dueDate: null,
  createdAt: "temporary-date-value"
}
```

Implementation notes: - Use a stable unique ID for each task. Do not
rely on array indexes as task identity. - Keep sample tasks in one
initial state array if sample data is needed. - Render tasks through
reusable components and `.map()`. - Display a useful empty state when no
tasks exist. - Keep temporary sample data clearly separated from future
database data.

### 1.3 Create task

Create a form that supports: - Title (required) - Description
(optional) - Status (default Pending) - Priority (default Medium) - Due
date (optional)

Requirements: - Validate the title and trim unnecessary whitespace. -
Prevent empty task creation. - Clear or reset the form after successful
creation. - Show clear feedback. - Newly created tasks should appear
immediately in the list and dashboard counts.

### 1.4 Read and view task

-   Show title, status, priority, and due date on each task card or row.
-   Allow users to view task details.
-   Format dates consistently.
-   Clearly indicate tasks without due dates.

### 1.5 Edit task

-   Provide an Edit action for every task.
-   Open an edit form populated with the selected task's existing
    values.
-   Save changes to the correct task using its stable ID.
-   Validate edited values.
-   Provide Cancel and Save Changes actions.
-   Do not use a browser `prompt()` as the final editing experience.

### 1.6 Delete task

-   Provide a Delete action.
-   Ask for confirmation before deleting.
-   Delete only the selected task.
-   Update the task list and statistics immediately.
-   Use the task's stable ID, not its array position.

### 1.7 Status and priority

-   Allow status changes among Pending, In Progress, and Completed.
-   Allow priority changes among Low, Medium, and High.
-   Use readable text badges and consistent colors.
-   Ensure dashboard counts update when status changes.

### 1.8 Search and filtering

-   Search tasks by title.
-   Filter by status.
-   Filter by priority.
-   Allow search and filters to work together.
-   Provide a clear-filters action.
-   Do not mutate the original task array when filtering.

### 1.9 Dashboard statistics

Display: - Total tasks - Pending tasks - In Progress tasks - Completed
tasks

Derive the values from the current task data. Do not hardcode the
counts.

### Deliverables

-   Complete frontend task dashboard.
-   Reusable task components and form.
-   Working in-memory CRUD operations.
-   Status and priority controls.
-   Search and filters.
-   Responsive navigation and layout.

### Acceptance checklist

-   [ ] Existing sample tasks display correctly.
-   [ ] A user can create a task.
-   [ ] A user can view task details.
-   [ ] A user can edit a task.
-   [ ] A user can delete a task after confirmation.
-   [ ] Status changes work.
-   [ ] Priority changes work.
-   [ ] Search works.
-   [ ] Status and priority filters work together.
-   [ ] Dashboard statistics update correctly.
-   [ ] Empty and validation states are handled.
-   [ ] Layout is usable on mobile and desktop.
-   [ ] No React console errors or key warnings remain.
-   [ ] Lint/build checks pass, or failures are reported accurately.

**Important:** This phase uses temporary React state. Data may reset on
refresh. Do not claim database persistence yet.

------------------------------------------------------------------------

## Phase 2 -- PostgreSQL and Prisma Setup

**Goal:** Configure the database layer and create the initial schema.

### Agent tasks

1.  Use the selected Supabase PostgreSQL project as the database host;
    do not require a separate local PostgreSQL installation.
2.  Add Prisma using a version compatible with the repository.
3.  Configure the database connection through an environment variable
    such as `DATABASE_URL`.
4.  Create or update `.env` and `.env.example`.
5.  Ensure `.env` is ignored by Git. Never place real credentials in
    `.env.example`.
6.  Create the Prisma schema for User and Task based on the blueprint.
7.  Define TaskStatus and TaskPriority enums.
8.  Add the User-to-Task one-to-many relation and suitable indexes.
9.  Consider Auth.js adapter requirements before finalizing the
    authentication models.
10. Run the appropriate Prisma validation, generation, and migration
    commands for the installed Prisma version.
11. Create a small development-only seed script only if useful and
    approved.
12. Do not put real user passwords or secrets in seed data.

Use the Supabase **Transaction pooler** URI (port `6543`) for app
runtime requests and the **Session pooler** URI (port `5432`) for Prisma
migrations. Set these as `DATABASE_URL` and `DIRECT_URL` respectively;
append `pgbouncer=true` to the transaction-pooler URL. Keep both URIs in
the ignored `.env` file and never expose them to browser code. Auth.js
remains the authentication provider; do not add Supabase Auth or the
Supabase JavaScript client.

Apply committed migrations to Supabase with `prisma migrate deploy`.
Use `prisma migrate dev` only when intentionally creating a new migration
and a development shadow database is available.

### Deliverables

-   PostgreSQL connection configuration.
-   Prisma schema.
-   Initial database migration.
-   Generated Prisma Client.
-   Safe environment-variable example.
-   Documented Supabase database setup instructions.

### Acceptance checklist

-   [ ] PostgreSQL connection works.
-   [ ] Prisma schema validates.
-   [ ] Migration applies successfully.
-   [ ] User and Task relationship is correct.
-   [ ] Enum values match the blueprint.
-   [ ] Environment secrets are not committed.
-   [ ] Prisma Client can be imported from the shared database utility.
-   [ ] Existing frontend still starts and builds.

**Stop before implementing task API operations.**

------------------------------------------------------------------------

## Phase 3 -- Backend Task Operations

**Goal:** Replace temporary task state as the source of truth with
database-backed task operations.

### Agent tasks

1.  Create a shared Prisma client utility in `lib/prisma.js` or the
    repository's established equivalent.
2.  Design Next.js Route Handlers or server actions consistently. Avoid
    implementing duplicate paths for the same operation.
3.  Implement task creation.
4.  Implement retrieval of the authenticated user's tasks.
5.  Implement retrieval of a single task owned by the authenticated
    user.
6.  Implement task updates.
7.  Implement task deletion.
8.  Implement filtering and search on the server where appropriate.
9.  Validate request data on the server.
10. Return suitable HTTP status codes and safe error messages.
11. Never trust a `userId` supplied by the browser as proof of
    ownership.
12. Scope every query and mutation using the authenticated user's ID. If
    authentication is not yet implemented, do not expose a public
    multi-user task API; use a clearly isolated development-only
    strategy approved by the user.
13. Avoid returning password hashes or internal sensitive fields.

### Suggested API contract

The exact paths may follow the existing repository conventions, but the
behavior should be equivalent to:

  Method   Endpoint            Purpose
  -------- ------------------- --------------------------------
  GET      `/api/tasks`        List current user's tasks
  POST     `/api/tasks`        Create a task for current user
  GET      `/api/tasks/[id]`   Get one owned task
  PATCH    `/api/tasks/[id]`   Update one owned task
  DELETE   `/api/tasks/[id]`   Delete one owned task

### Deliverables

-   Database-backed task operations.
-   Server-side validation.
-   Consistent response/error handling.
-   API testing notes or Postman collection if useful.

### Acceptance checklist

-   [ ] Create operation stores a task in PostgreSQL.
-   [ ] List operation returns only the current user's tasks.
-   [ ] Single-task retrieval checks ownership.
-   [ ] Update operation checks ownership.
-   [ ] Delete operation checks ownership.
-   [ ] Invalid inputs are rejected safely.
-   [ ] Missing records return appropriate responses.
-   [ ] No sensitive fields are exposed.
-   [ ] API tests cover success and failure cases.

**Stop before authentication implementation if Phase 4 has not been
requested.**

------------------------------------------------------------------------

## Phase 4 -- Authentication and Protected Access

**Goal:** Add secure registration, login, logout, and protected
application access.

### Agent tasks

1.  Select an Auth.js configuration compatible with the installed
    Next.js version.
2.  Use the Credentials provider if the application uses email/password
    login.
3.  Hash passwords with bcryptjs before storing them.
4.  Verify submitted passwords against stored hashes during login.
5.  Validate registration fields and enforce unique email addresses.
6.  Configure session handling securely.
7.  Add the required Auth.js database models/adapter if the chosen
    strategy requires them.
8.  Protect authenticated pages and server-side operations.
9.  Redirect unauthenticated users to the login screen.
10. Redirect authenticated users away from login/register pages where
    appropriate.
11. Implement logout.
12. Keep secrets in environment variables.
13. Ensure the server obtains the user identity from the trusted
    session, not from client-supplied IDs.

### Deliverables

-   Registration flow.
-   Login flow.
-   Logout flow.
-   Auth.js configuration.
-   Protected application pages and server operations.
-   Updated database migrations if required.

### Acceptance checklist

-   [ ] New user can register.
-   [ ] Duplicate email is rejected.
-   [ ] Password is stored as a hash, not plain text.
-   [ ] Correct credentials allow login.
-   [ ] Incorrect credentials are rejected.
-   [ ] Logout ends the session.
-   [ ] Protected pages require authentication.
-   [ ] Session identity is verified on the server.
-   [ ] Secrets are not exposed to the client.
-   [ ] Existing task functionality remains intact.

------------------------------------------------------------------------

## Phase 5 -- Connect the Frontend to Persistent User Data

**Goal:** Connect the completed interface to authenticated,
database-backed task operations.

### Agent tasks

1.  Replace temporary in-memory sample task state with data loaded from
    the backend.
2.  Load tasks for the authenticated user.
3.  Connect create, edit, delete, status, and priority actions to the
    backend.
4.  Ensure the UI refreshes or updates consistently after successful
    operations.
5.  Load dashboard statistics from the user's persisted tasks or
    calculate them from the retrieved task collection.
6.  Connect search and filters to the chosen backend/client filtering
    approach.
7.  Handle loading, empty, validation, and server-error states.
8.  Prevent duplicate submissions while requests are in progress.
9.  Ensure a refresh does not remove saved tasks.
10. Verify that switching users never reveals another user's tasks.

### Deliverables

-   Fully connected frontend.
-   Persistent task operations.
-   User-specific dashboard statistics.
-   Loading and error feedback.

### Acceptance checklist

-   [ ] Registration/login leads to the correct user dashboard.
-   [ ] Existing saved tasks load after login.
-   [ ] Creating a task persists after refresh.
-   [ ] Editing a task persists after refresh.
-   [ ] Status and priority updates persist.
-   [ ] Deleting a task persists.
-   [ ] Search and filters work with saved data.
-   [ ] Dashboard counts match database records.
-   [ ] User A cannot see or change User B's tasks.
-   [ ] Loading, empty, and error states work.

------------------------------------------------------------------------

## Phase 6 -- Quality, Security, Accessibility, and Responsive Refinement

**Goal:** Make the application reliable, safe, and comfortable to use.

### Agent tasks

1.  Review all screens against the UI/UX guidelines in `blueprint.md`.
2.  Test desktop, tablet, and mobile layouts.
3.  Check form labels, keyboard navigation, focus states, and color
    contrast.
4.  Ensure status and priority are communicated by text as well as
    color.
5.  Review server-side validation and authorization.
6.  Review error messages so they do not expose secrets or internal
    stack traces.
7.  Check date handling and due-date display.
8.  Test empty, loading, error, and success states.
9.  Remove unused code and dependencies only when safe.
10. Run lint and production build.
11. Fix issues introduced by the project changes.
12. Document any remaining known limitations.

### Acceptance checklist

-   [ ] Responsive layouts work on desktop, tablet, and mobile.
-   [ ] Forms have clear labels and validation.
-   [ ] Keyboard navigation is usable.
-   [ ] Color contrast and status labels are clear.
-   [ ] No cross-user data access is possible.
-   [ ] Server-side authorization is applied to every protected task
    operation.
-   [ ] No secrets are committed.
-   [ ] No critical console or server errors remain.
-   [ ] Lint and production build pass, or remaining failures are
    documented.
-   [ ] Main user journeys have been manually tested.

------------------------------------------------------------------------

## Phase 7 -- Deployment and Release

**Goal:** Prepare and deploy a production version.

### Agent tasks

1.  Confirm the intended hosting provider with the user before making
    provider-specific changes.
2.  Provision a production PostgreSQL database.
3.  Configure production environment variables securely.
4.  Configure the production database URL and Auth.js secret.
5.  Apply migrations using the production-safe migration command.
6.  Configure the application deployment.
7.  Verify authentication callback and application URLs.
8.  Test registration, login, task CRUD, filtering, and logout in
    production.
9.  Confirm that secrets are not present in client bundles or repository
    history.
10. Document deployment and rollback considerations.

### Deliverables

-   Deployed application.
-   Production database connection.
-   Environment setup documentation.
-   Final test report and known limitations.

### Acceptance checklist

-   [ ] Production application is reachable.
-   [ ] Production database connection works.
-   [ ] Migrations are applied.
-   [ ] Authentication works on the deployed domain.
-   [ ] Core task workflows work in production.
-   [ ] User data remains isolated.
-   [ ] Environment secrets are configured securely.
-   [ ] Deployment steps are documented.

------------------------------------------------------------------------

# 4. Cross-Phase Quality Requirements

These requirements apply to every phase.

## 4.1 Code quality

-   Use clear, descriptive names.
-   Keep components focused on one responsibility.
-   Avoid unnecessary duplication.
-   Keep server-only code out of client components.
-   Use `"use client"` only where client-side state or browser
    interaction is needed.
-   Follow the repository's existing formatting and conventions.
-   Add comments only where they clarify non-obvious logic.

## 4.2 Data and security

-   Treat all client input as untrusted.
-   Validate important data on the server.
-   Never trust a user ID from the request body for authorization.
-   Enforce task ownership in every database operation.
-   Never return password hashes.
-   Keep secrets in environment variables.
-   Use safe database access patterns.

## 4.3 User experience

-   Provide visible feedback for user actions.
-   Avoid silent failures.
-   Prevent accidental deletion with confirmation.
-   Keep forms simple and consistent.
-   Ensure the application remains usable on small screens.
-   Include empty, loading, and error states.

## 4.4 Testing and reporting

For each phase: - Run relevant lint checks. - Run a production build
when practical. - Test the changed user journeys. - Report the actual
command output or a clear summary. - Separate verified behavior from
behavior that has not been tested. - List remaining issues before asking
for approval to continue.

------------------------------------------------------------------------

# 5. Required Agent Completion Report

At the end of each requested phase, use this report format in the
agent's response. This report is for the user and must not be written
into `blueprint.md` or this build guide.

``` text
TASKMANAGE – PHASE REPORT

Phase:
Phase name:

Implementation:
- Completed changes:
- Files created:
- Files modified:
- Dependencies added:

Verification:
- Lint:
- Build:
- Tests:
- Manual checks:

Acceptance criteria:
- Passed:
- Not passed:
- Not tested:

Remaining issues:
- ...

Next recommended phase:
- ...

Status:
- Complete / Partially complete / Blocked

Waiting for user confirmation before starting another phase.
```

A phase is **Complete** only when its acceptance criteria are satisfied.
If some criteria remain, report **Partially complete** or **Blocked**
and explain why.

------------------------------------------------------------------------

# 6. Final Product Acceptance

TaskManage's initial release is ready when:

-   Users can register, log in, and log out.
-   Each user can manage only their own tasks.
-   Tasks support title, description, status, priority, and optional due
    date.
-   Create, read, update, and delete operations work.
-   Search and filters work.
-   Dashboard statistics reflect persistent data.
-   Data survives page refreshes and new sessions.
-   Responsive layouts and important accessibility basics are in place.
-   Important error and empty states are handled.
-   Production deployment and database configuration are verified.

**End of TaskManage Build Guide**
