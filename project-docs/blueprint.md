# TaskManage -- Project Blueprint

**Document type:** Product and technical blueprint\
**Version:** 1.0\
**Project:** TaskManage\
**Status:** Implemented product baseline; see the current implementation snapshot in Section 11.
**Last synchronized:** 2026-12-10

------------------------------------------------------------------------

## 1. Project Overview

TaskManage is a full-stack task management web application that helps
individual users create, organize, prioritize, and track their tasks
from one dashboard.

Users can register and log in, manage their own tasks, set
due dates and priorities, update task statuses, and monitor their
progress.

### 1.1 Project objectives

-   Provide a simple place to manage personal tasks.
-   Make creating, editing, viewing, and deleting tasks easy.
-   Help users understand their workload through dashboard statistics.
-   Help users organize work using status, priority, and due dates.
-   Keep each user's tasks private to their account.

### 1.2 Initial project scope

The first release focuses on individual task management.

**Included in the initial release:** - User registration, login, and
logout. - Personal dashboard. - Task creation, viewing, editing, and
deletion. - Task status management. - Task priority management. - Due
dates. - Search and filtering. - Dashboard statistics. - Persistent
storage using PostgreSQL.

**Not included in the initial release:** - Team workspaces and task
assignment to other users. - Comments and file attachments. - Real-time
collaboration. - Push notifications and automated reminders. - Advanced
role and permission management.

Those exclusions applied to the initial release. The current implemented
feature set is summarized in Section 11.

------------------------------------------------------------------------

## 2. Fixed Technology Stack

The project will use the following technologies consistently.

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Application framework   Next.js (App Router)    Main application,
                                                  pages, routing, and
                                                  server-side
                                                  functionality

  UI library              React                   Reusable components and
                                                  interactive interfaces

  Language                JavaScript              Application development

  Styling                 Tailwind CSS            Layout, colors,
                                                  spacing, and responsive
                                                  styling

  Database                PostgreSQL              Persistent storage for
                                                  users and tasks

  ORM                     Prisma                  Database schema,
                                                  queries, and migrations

  Authentication          Auth.js                 User authentication and
                                                  session management

  Password hashing        bcryptjs                Secure password hashing
                                                  for credentials-based
                                                  registration/login

  Version control         Git and GitHub          Source control and
                                                  project collaboration

  API testing             Postman                 Testing backend
                                                  endpoints where
                                                  applicable
  -----------------------------------------------------------------------

### 2.1 Architecture decision

TaskManage will be a **single Next.js full-stack application**.

-   React components will provide the user interface.
-   Next.js server-side functionality and Route Handlers will handle
    backend operations.
-   Prisma will communicate with PostgreSQL.
-   Supabase may host PostgreSQL; application database access remains
    server-side through Prisma.
-   Auth.js will manage authentication and sessions.
-   Supabase Auth and the Supabase JavaScript client are not part of the
    selected authentication/database integration.

A separate Express.js backend is not required for the planned
application.

### 2.2 Development environment

-   Operating system: Windows 11
-   Code editor: Visual Studio Code
-   Runtime: Node.js
-   Package manager: npm
-   Local development URL: `http://localhost:3000`

------------------------------------------------------------------------

## 3. Screen Map

The screen map describes the pages users can access.

``` text
TaskManage
│
├── Public Area
│   ├── Register
│   └── Login
│
└── Authenticated Application
    ├── Dashboard
    │
    ├── My Tasks
    │   ├── All Tasks
    │   ├── Create Task
    │   └── Edit Task
    │
    ├── Pending Tasks
    │
    ├── In Progress Tasks
    │
    ├── Completed Tasks
    │
    └── Account
        └── Logout
```

### 3.1 Screen descriptions

  -----------------------------------------------------------------------
  Screen                  Purpose                 Main content
  ----------------------- ----------------------- -----------------------
  Register                Create an account       Name, email, password,
                                                  confirm password

  Login                   Access an account       Email and password

  Dashboard               Show an overview        Statistics, recent
                                                  tasks, quick actions

  My Tasks                Manage all tasks        Task list, search,
                                                  filters, create action

  Create Task             Add a task              Title, description,
                                                  priority, due date

  Edit Task               Update a task           Existing task details
                                                  in an editable form

  Pending Tasks           View pending work       Tasks with Pending
                                                  status

  In Progress Tasks       View active work        Tasks with In Progress
                                                  status

  Completed Tasks         View finished work      Tasks with Completed
                                                  status

  Account                 Account actions         Basic account
                                                  information and logout
  -----------------------------------------------------------------------

The Create Task and Edit Task screens may be implemented as dedicated
pages, dialogs, or modals. The final interaction pattern can be selected
during UI implementation.

------------------------------------------------------------------------

## 4. Navigation Structure

### 4.1 Main navigation

The authenticated application will use a sidebar on desktop.

  Navigation item   Destination
  ----------------- -----------------------------
  Dashboard         `/dashboard`
  My Tasks          `/tasks`
  Pending           `/tasks?status=PENDING`
  In Progress       `/tasks?status=IN_PROGRESS`
  Completed         `/tasks?status=COMPLETED`
  Account           `/account`
  Logout            Ends the current session

### 4.2 Navigation behavior

-   The TaskManage logo or application name should lead to the
    dashboard.
-   The active navigation item should be visually highlighted.
-   Selecting a task status should open the corresponding filtered task
    list.
-   The user should be able to return to the dashboard from the sidebar.
-   Logout should end the authenticated session and redirect to the
    login screen.
-   On smaller screens, the sidebar should collapse into a mobile
    navigation menu.

### 4.3 Suggested route structure

``` text
app/
├── (auth)/
│   ├── login/
│   │   └── page.js
│   └── register/
│       └── page.js
│
├── (app)/
│   ├── dashboard/
│   │   └── page.js
│   ├── tasks/
│   │   ├── page.js
│   │   ├── new/
│   │   │   └── page.js
│   │   └── [id]/
│   │       └── edit/
│   │           └── page.js
│   └── account/
│       └── page.js
│
├── api/
│   └── auth/
│       └── [...nextauth]/
│           └── route.js
│
├── layout.js
└── globals.css

components/
├── Sidebar.js
├── Header.js
├── TaskCard.js
├── TaskForm.js
├── TaskList.js
├── StatCard.js
└── StatusBadge.js

lib/
├── prisma.js
└── auth.js

prisma/
└── schema.prisma
```

This is the planned structure. It can be adjusted as the implementation
grows. Next.js route groups such as `(auth)` and `(app)` organize pages
without adding those group names to the URL.

### 4.4 Implemented page routes

The current App Router pages are `/`, `/register`, `/login`,
`/onboarding`, `/tasks`, `/tasks/[id]`, `/projects`, `/goals`,
`/profile`, `/settings`, `/timeline`, `/roadmap`, and `/coach`.
Calendar, Focus, deleted-task history, and task filters are workspace
views in the authenticated dashboard.

------------------------------------------------------------------------

## 5. Core Features and Functional Requirements

### 5.1 Authentication

Users should be able to:

-   Register with their name, email, and password.
-   Log in using their credentials.
-   Log out securely.
-   Access protected application pages only after authentication.
-   Access only the tasks associated with their account.

Passwords must never be stored as plain text. Passwords should be hashed
using bcryptjs before being stored.

### 5.2 Dashboard

The dashboard should display:

-   Total tasks.
-   Pending tasks.
-   In Progress tasks.
-   Completed tasks.
-   A list of recently created or updated tasks.
-   A quick action to create a task.

All statistics must be calculated from the authenticated user's tasks.

### 5.3 Create task

A user should be able to create a task with:

-   Title (required).
-   Description (optional).
-   Priority.
-   Due date (optional).
-   Initial status.

Default values: - Status: `PENDING` - Priority: `MEDIUM`

After successful creation, the new task should appear in the task list
and dashboard statistics should update.

### 5.4 View tasks

Users should be able to:

-   View all their tasks.
-   See the title, status, priority, and due date.
-   Open a task to view or edit its details.
-   See a useful empty state when no tasks exist.

### 5.5 Edit task

Users should be able to update:

-   Title.
-   Description.
-   Status.
-   Priority.
-   Due date.

Changes should be validated and saved to the database.

### 5.6 Delete task

Users should be able to delete their own tasks.

-   Ask for confirmation before deletion.
-   Remove the task from the visible list after successful deletion.
-   Update dashboard statistics.
-   Do not allow one user to delete another user's task.

### 5.7 Status management

A task can have one of three statuses:

  Status          Meaning
  --------------- ------------------------------
  `PENDING`       Work has not started
  `IN_PROGRESS`   Work is currently being done
  `COMPLETED`     Work is finished

Changing a task's status should update the task and the dashboard
counts.

### 5.8 Priority management

A task can have one of three priority levels:

  Priority   Meaning
  ---------- ----------------------
  `LOW`      Can be handled later
  `MEDIUM`   Normal importance
  `HIGH`     Needs more attention

Priority should be visible on task cards and available as a filter.

### 5.9 Due date management

-   Users can optionally set a due date.
-   The due date should be displayed in a readable format.
-   Overdue tasks should be visually distinguishable.
-   Tasks without a due date should display a suitable label or omit the
    date.

### 5.10 Search and filtering

Users should be able to:

-   Search tasks by title.
-   Filter by status.
-   Filter by priority.
-   Combine search and filters where practical.
-   Clear filters and return to the full task list.

### 5.11 Dashboard statistics

The dashboard should calculate:

-   **Total:** all tasks owned by the user.
-   **Pending:** tasks with `PENDING` status.
-   **In Progress:** tasks with `IN_PROGRESS` status.
-   **Completed:** tasks with `COMPLETED` status.

The counts must be based on database records, not fixed sample values.

------------------------------------------------------------------------

## 6. Data Model Schema

The original design began with `User` and `Task`. The implemented schema
has since expanded to support workspace organization, recurring tasks,
activity, progression, Focus sessions, preferences, and notification
subscriptions. Section 6.7 records the current model inventory; the
Prisma schema remains authoritative.

### 6.1 Relationship

``` text
User
 │
 │ 1
 │
 │ owns
 │
 │ many
 ▼
Task
```

Relationship: **One-to-Many**

-   One user can have multiple tasks.
-   Each task belongs to one user.
-   Deleting a user should delete their associated tasks, according to
    the configured cascade behavior.

### 6.2 User model

This is the initial field sketch. The current model also includes
timezone/onboarding and Coach preferences, Focus defaults, and progression
fields as listed in Section 6.7.

  -----------------------------------------------------------------------
  Field             Type              Rules             Purpose
  ----------------- ----------------- ----------------- -----------------
  `id`              String            Primary key       Unique user
                                                        identifier

  `name`            String            Required          User's display
                                                        name

  `email`           String            Required, unique  Login email

  `passwordHash`    String            Required for      Hashed password
                                      credentials       
                                      accounts          

  `createdAt`       DateTime          Default current   Account creation
                                      time              time

  `updatedAt`       DateTime          Automatically     Last account
                                      updated           update
  -----------------------------------------------------------------------

### 6.3 Task model

This is the initial field sketch. The current task model additionally
supports recurrence, soft deletion, archiving, quantitative targets,
completion notes/mood, and optional project/goal links (Section 6.7).

  Field           Type       Rules                   Purpose
  --------------- ---------- ----------------------- ------------------------
  `id`            String     Primary key             Unique task identifier
  `title`         String     Required                Task name
  `description`   String     Optional                Task details
  `status`        Enum       Default `PENDING`       Current task status
  `priority`      Enum       Default `MEDIUM`        Task importance
  `dueDate`       DateTime   Optional                Task deadline
  `createdAt`     DateTime   Default current time    Creation time
  `updatedAt`     DateTime   Automatically updated   Last update time
  `userId`        String     Required, foreign key   Owner of the task

### 6.4 Enum definitions

**TaskStatus**

``` prisma
enum TaskStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
}
```

**TaskPriority**

``` prisma
enum TaskPriority {
  LOW
  MEDIUM
  HIGH
}
```

### 6.5 Initial Prisma schema

The following is the historical starting schema, not the current
database definition. Auth.js uses credentials and JWT sessions; see
Section 6.7 and `taskmanage/prisma/schema.prisma` for the current model.

``` prisma
enum TaskStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
}

enum TaskPriority {
  LOW
  MEDIUM
  HIGH
}

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  tasks        Task[]
}

model Task {
  id          String       @id @default(cuid())
  title       String
  description String?
  status      TaskStatus   @default(PENDING)
  priority    TaskPriority @default(MEDIUM)
  dueDate     DateTime?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  userId      String
  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([userId, status])
}
```

### 6.6 Data rules

-   Every task must have an owner.
-   A task title cannot be empty.
-   Status and priority must use the defined enum values.
-   Due date may be empty.
-   Every task query must be scoped to the authenticated user's ID.
-   The backend must verify ownership before reading, updating, or
    deleting a task.
-   The database is the permanent source of task data. React state is
    used for interface updates, not as permanent storage.

### 6.7 Current implemented schema

The current schema is defined by `taskmanage/prisma/schema.prisma` and
its checked-in migrations.

| Model | Implemented purpose and key data |
|---|---|
| `User` | Credentials identity, name/email, timezone initialization, onboarding state, optional AI Coach consent, avatar color, default Focus duration, XP/level/rank/streaks. |
| `Task` | Owned task details, status/priority, recurrence frequency/weekdays/parent, due/reminder dates, archive/soft-delete state, completion metadata, optional project/goal links, quantitative target and note/mood fields. |
| `Project` | Owned project or challenge, dates, weighted completion target, color/icon, optional goal, completion reward state. |
| `Goal` | Owned outcome, target date, active/paused/achieved status, color, linked projects/tasks. |
| `SavedFilterView` | Per-user named task filters stored as JSON. |
| `PushSubscription` | Per-user browser endpoint/keys and separate task-reminder and Focus-notification preferences. |
| `TaskActivity` | Per-user task activity history, including deletion/restoration, completion, recurrence, archive, and level events. Task-linked records cascade when the task is permanently deleted; unlinked progression events are preserved. |
| `FocusSession` | Timer/manual session state, elapsed/planned time, completion, notification delivery state, and optional task/project links. |
| `TaskCompletionLog` | Completion date/time, task snapshot, XP/multiplier, and reversal timestamp. |
| `UserAchievement` | Per-user achievement unlock and reward history. |

Implemented enums include task status/priority/frequency/difficulty,
project kind, goal status, task activity action, and Focus session
status/source/notification status. User-owned records are scoped by
`userId`; deletion behavior is defined by their Prisma relations.

------------------------------------------------------------------------

## 7. UI/UX Guidelines

### 7.1 Visual direction

TaskManage should have a clean, modern, minimal dashboard design.

Suggested visual style: - Primary color: Blue. - Background: Light gray
or off-white. - Cards: White with subtle shadows. - Text: Dark gray or
near-black. - Borders: Light gray. - Rounded corners: Consistent,
moderate radius. - Spacing: Comfortable and consistent.

### 7.2 Status colors

Use consistent colors throughout the application.

  Status        Suggested visual color
  ------------- ------------------------
  Pending       Yellow or amber
  In Progress   Blue
  Completed     Green

Status should be communicated through text as well as color.

### 7.3 Priority indicators

  Priority   Suggested visual treatment
  ---------- ----------------------------
  High       Red indicator
  Medium     Orange or amber indicator
  Low        Gray or blue indicator

### 7.4 Layout guidelines

**Desktop** - Sidebar on the left. - Main content on the right. -
Dashboard statistics displayed in a row. - Task cards or a task table
below the statistics.

**Tablet** - Compact or collapsible sidebar. - Statistics arranged in
fewer columns. - Task content should remain readable.

**Mobile** - Sidebar becomes a menu or compact navigation. - Statistics
stack or use a responsive grid. - Task cards use a single-column
layout. - Buttons and form controls should be easy to tap.

### 7.5 Reusable components

Build reusable components instead of repeating the same markup.

  Component         Responsibility
  ----------------- --------------------------------
  `Sidebar`         Main application navigation
  `Header`          Page title and account actions
  `StatCard`        Displays a dashboard count
  `TaskCard`        Displays an individual task
  `TaskList`        Displays a collection of tasks
  `TaskForm`        Creates or edits task details
  `StatusBadge`     Displays task status
  `PriorityBadge`   Displays task priority
  `ConfirmDialog`   Confirms destructive actions

### 7.6 Forms and feedback

-   Mark required fields clearly.
-   Show helpful validation messages.
-   Disable submission while a request is being processed.
-   Show success or error feedback after important actions.
-   Preserve entered values when validation fails where practical.
-   Ask for confirmation before deleting a task.

### 7.7 Empty, loading, and error states

Every important screen should handle these states.

-   **Loading:** Show a clear loading indicator while data is being
    fetched.
-   **Empty:** Explain that no tasks exist and provide a Create Task
    action.
-   **Error:** Display a friendly message and allow retry when
    appropriate.
-   **Success:** Confirm that the requested action was completed.

### 7.8 Accessibility and usability

-   Use readable font sizes and sufficient contrast.
-   Use labels for form fields.
-   Ensure buttons and controls are keyboard accessible.
-   Do not rely only on colors to communicate status or priority.
-   Use clear button names such as "Add Task", "Save Changes", and
    "Delete".
-   Keep navigation and interaction patterns consistent.

------------------------------------------------------------------------

## 8. Security and Data Integrity

-   Store password hashes, never plain-text passwords.
-   Keep database credentials and authentication secrets in environment
    variables.
-   Do not expose secrets in client-side code or commit them to GitHub.
-   Validate and sanitize user input on the server.
-   Protect authenticated routes and backend operations.
-   Check task ownership on every task read, update, and delete
    operation.
-   Use Prisma's parameterized query mechanisms rather than constructing
    unsafe SQL.
-   Return only the user information needed by the client.

------------------------------------------------------------------------

## 9. Development Roadmap

Development should happen in small, testable phases.

  -----------------------------------------------------------------------
  Phase                   Work                    Expected result
  ----------------------- ----------------------- -----------------------
  1                       Complete frontend task  Working dashboard and
                          management              task interactions

  2                       Improve task forms and  Priority, due dates,
                          UI                      validation, search,
                                                  filters

  3                       Set up PostgreSQL and   Database connected and
                          Prisma                  schema migrated

  4                       Implement backend task  Tasks saved and
                          operations              retrieved from the
                                                  database

  5                       Implement               Registration, login,
                          authentication          logout, protected pages

  6                       Connect user-specific   Each user sees only
                          data                    their own tasks

  7                       Test and refine         Reliable, responsive
                                                  application

  8                       Deploy                  Publicly accessible
                                                  application
  -----------------------------------------------------------------------

### Development principle

Learn and implement one feature at a time. Test each feature before
moving to the next phase. Do not introduce database and authentication
complexity before the frontend fundamentals are understood.

------------------------------------------------------------------------

## 10. Definition of Done

The initial version of TaskManage can be considered complete when:

-   A user can register, log in, and log out.
-   Authenticated users can access their dashboard.
-   Users can create, view, edit, and delete their own tasks.
-   Users can change task status and priority.
-   Users can set and view due dates.
-   Search and filters work correctly.
-   Dashboard statistics reflect saved task records.
-   Data remains available after refreshing or reopening the
    application.
-   Users cannot access or modify another user's tasks.
-   The application works on desktop and mobile layouts.
-   Important loading, empty, success, and error states are handled.

------------------------------------------------------------------------

## 11. Current implementation and verification baseline

The initial task-management scope has expanded into a personal
productivity workspace:

- Dashboard/Today cockpit, CRUD, search/filter/sort, calendar, recurring
  tasks, deleted-task restore, and bulk actions.
- Goals/projects, onboarding/profile preferences, progression, streaks,
  achievements, and activity timeline.
- Task detail completion analytics with a 30-day heatmap and four-week
  totals; weekly completion trends and Focus hours use the user's saved
  timezone.
- Focus timer/manual sessions and optional task-reminder/Focus browser
  notifications.
- CSV/Excel export and validated JSON workspace backup/merge restore.
- Optional OpenAI Coach with explicit consent and confirm-before-apply
  proposal previews.

Authenticated API families live under `/api`: Auth.js credentials,
tasks and task analytics/deletion, activity, Focus and weekly insights,
projects/goals, progression, saved views, onboarding/profile/account,
push subscriptions, exports/backups, Coach, and both scheduled
notification handlers. Route handlers enforce authentication and
user-scoped data access; scheduled handlers use `CRON_SECRET`.

Automated checks use Node's test runner for unit tests and Playwright for
database-backed API/auth/browser integration tests. Run
`npm run lint`, `npm test`, and `npm run db:validate` in `taskmanage`.
Playwright requires a dedicated disposable Postgres database in
`E2E_DATABASE_URL`; never point it at production. Apply migrations and
build before `npm run test:e2e`. The pull-request workflow in
`.github/workflows/ci.yml` provisions a temporary Postgres service and
runs migrations, lint, unit tests, schema validation, production build,
and Chromium E2E tests.

The current phase checklist and exact verification results are tracked
in `project-docs/progress.md`; generated test reports are not committed.

**End of TaskManage Blueprint -- Version 1.1**
