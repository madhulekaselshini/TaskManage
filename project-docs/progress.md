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
  Overall project status       Not assessed
  Current phase                Phase 0 -- Repository Audit
  Last updated                 YYYY-MM-DD
  Updated by                   Not recorded
  Latest verified commit       Not recorded
  Application startup status   Not assessed
  Lint status                  Not assessed
  Production build status      Not assessed

**Overall status options:** Not assessed / Not started / In progress /
Partially complete / Blocked / Complete

## 1.2 Phase summary

Update this table whenever a phase status changes.

  ---------------------------------------------------------------------------------
  Phase          Name             Status         Completion     Notes
                                                 date           
  -------------- ---------------- -------------- -------------- -------------------
  0              Repository Audit Not assessed   ---            Inspect existing
                 and Project                                    repository first
                 Baseline                                       

  1              Frontend Task    Not started    ---            In-memory frontend
                 Management                                     CRUD and UI
                 Experience                                     

  2              PostgreSQL and   Not started    ---            Database and schema
                 Prisma Setup                                   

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

**Status:** Not assessed

### Checklist

-   [ ] Read `blueprint.md`.
-   [ ] Read `build_guide.md`.
-   [ ] Inspect repository structure.
-   [ ] Inspect `package.json` and available scripts.
-   [ ] Confirm Next.js version and App Router usage.
-   [ ] Confirm the project uses JavaScript, not TypeScript.
-   [ ] Inspect Tailwind CSS configuration.
-   [ ] Inspect existing pages, components, styles, and task logic.
-   [ ] Run the application and record startup result.
-   [ ] Run lint command if available and record result.
-   [ ] Run production build if practical and record result.
-   [ ] Identify existing working features.
-   [ ] Identify missing or incomplete features.
-   [ ] Record risks and recommended starting point.
-   [ ] Confirm no existing working feature was overwritten.

### Phase 0 evidence and notes

-   Repository structure:
-   Existing working features:
-   Missing features:
-   Startup command/result:
-   Lint command/result:
-   Build command/result:
-   Risks/blockers:

**Phase 0 acceptance:** Complete only when the repository is understood,
the current state is documented, and the checks above have been
assessed.

------------------------------------------------------------------------

## Phase 1 -- Complete the Frontend Task Management Experience

**Goal:** Complete the task management UI using temporary in-memory
state.

**Status:** Not started

### 1.1 Dashboard and layout

-   [ ] Dashboard layout is implemented.
-   [ ] Sidebar navigation is implemented.
-   [ ] Active navigation item is highlighted.
-   [ ] Main content area is consistent across screens.
-   [ ] Desktop layout works.
-   [ ] Tablet layout works.
-   [ ] Mobile layout works.

### 1.2 Task data and task list

-   [ ] A consistent task object shape is used.
-   [ ] Each task has a stable unique ID.
-   [ ] Sample tasks are stored in one initial state array, if sample
    data is used.
-   [ ] Tasks are rendered using reusable components.
-   [ ] Task title is displayed.
-   [ ] Task status is displayed.
-   [ ] Task priority is displayed.
-   [ ] Due date is displayed when present.
-   [ ] Empty task state is implemented.
-   [ ] Array indexes are not used as task identity.

### 1.3 Create task

-   [ ] Create task form is implemented.
-   [ ] Title is required.
-   [ ] Description is optional.
-   [ ] Status defaults to Pending.
-   [ ] Priority defaults to Medium.
-   [ ] Due date is optional.
-   [ ] Empty or whitespace-only titles are rejected.
-   [ ] Form resets after successful creation.
-   [ ] New task appears in the list.
-   [ ] Dashboard statistics update after creation.

### 1.4 View task

-   [ ] User can view task details.
-   [ ] Task details show the available fields.
-   [ ] Dates use a consistent readable format.
-   [ ] Missing due date is handled clearly.

### 1.5 Edit task

-   [ ] Every task has an Edit action.
-   [ ] Edit form is populated with existing values.
-   [ ] User can update the title.
-   [ ] User can update the description.
-   [ ] User can update the status.
-   [ ] User can update the priority.
-   [ ] User can update the due date.
-   [ ] Save Changes works.
-   [ ] Cancel works.
-   [ ] Invalid values are rejected.
-   [ ] The correct task is updated using its stable ID.
-   [ ] Browser `prompt()` is not used as the final editing experience.

### 1.6 Delete task

-   [ ] Every task has a Delete action.
-   [ ] Confirmation is requested before deletion.
-   [ ] Only the selected task is deleted.
-   [ ] Dashboard statistics update after deletion.

### 1.7 Status and priority

-   [ ] Pending status works.
-   [ ] In Progress status works.
-   [ ] Completed status works.
-   [ ] Low priority works.
-   [ ] Medium priority works.
-   [ ] High priority works.
-   [ ] Status and priority are visually distinguishable.
-   [ ] Dashboard counts update after status changes.

### 1.8 Search and filters

-   [ ] Search by task title works.
-   [ ] Status filter works.
-   [ ] Priority filter works.
-   [ ] Search and filters can be combined.
-   [ ] Clear filters works.
-   [ ] Filtering does not mutate the original task array.

### 1.9 Dashboard statistics

-   [ ] Total task count is dynamic.
-   [ ] Pending task count is dynamic.
-   [ ] In Progress task count is dynamic.
-   [ ] Completed task count is dynamic.
-   [ ] Counts match the current task collection.

### Phase 1 verification

-   [ ] No React console errors remain.
-   [ ] No missing-key warnings remain.
-   [ ] Create, view, edit, and delete were manually tested.
-   [ ] Status and priority changes were manually tested.
-   [ ] Search and filters were manually tested.
-   [ ] Empty and validation states were tested.
-   [ ] Lint result was recorded.
-   [ ] Build result was recorded.

### Phase 1 evidence and notes

-   Files created:
-   Files modified:
-   Manual test results:
-   Lint command/result:
-   Build command/result:
-   Known issues:

**Important:** Phase 1 uses temporary in-memory state. Refreshing the
page may reset tasks. Do not mark database persistence as complete in
this phase.

------------------------------------------------------------------------

## Phase 2 -- PostgreSQL and Prisma Setup

**Goal:** Configure PostgreSQL and create the initial database schema.

**Status:** Not started

### Checklist

-   [ ] PostgreSQL installation/service status confirmed.
-   [ ] Development database created or setup instructions documented.
-   [ ] Prisma dependency installed with a compatible version.
-   [ ] Database connection configured using `DATABASE_URL`.
-   [ ] `.env` is excluded from Git.
-   [ ] `.env.example` is present and contains placeholders only.
-   [ ] Prisma schema created.
-   [ ] User model defined.
-   [ ] Task model defined.
-   [ ] TaskStatus enum defined.
-   [ ] TaskPriority enum defined.
-   [ ] User-to-Task one-to-many relation defined.
-   [ ] Appropriate indexes added.
-   [ ] Auth.js adapter schema requirements considered.
-   [ ] Prisma schema validation succeeds.
-   [ ] Prisma Client generated successfully.
-   [ ] Initial migration created.
-   [ ] Migration applied successfully.
-   [ ] Shared Prisma client utility created.
-   [ ] Existing frontend still starts.
-   [ ] Existing frontend still builds.

### Phase 2 evidence and notes

-   PostgreSQL version/status:
-   Prisma version:
-   Database name (do not record credentials):
-   Migration name:
-   Commands/results:
-   Files created or modified:
-   Blockers/known issues:

**Phase 2 acceptance:** Database connection, schema validation,
migration, and Prisma Client generation must be verified.

------------------------------------------------------------------------

## Phase 3 -- Backend Task Operations

**Goal:** Implement database-backed task operations.

**Status:** Not started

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

**Status:** Not started

### Checklist

-   [ ] Auth.js configuration implemented.
-   [ ] Authentication strategy selected and documented.
-   [ ] Credentials provider configured if using email/password.
-   [ ] Registration form implemented.
-   [ ] Registration server operation implemented.
-   [ ] Duplicate email is rejected.
-   [ ] Passwords are hashed using bcryptjs.
-   [ ] Login form implemented.
-   [ ] Correct credentials allow login.
-   [ ] Incorrect credentials are rejected.
-   [ ] Session handling configured.
-   [ ] Required adapter/database models added if applicable.
-   [ ] Protected application pages implemented.
-   [ ] Unauthenticated users are redirected appropriately.
-   [ ] Authenticated users are redirected appropriately from auth
    pages.
-   [ ] Logout works.
-   [ ] Server obtains identity from trusted session.
-   [ ] Secrets are stored in environment variables.
-   [ ] Authentication behavior tested.

### Phase 4 evidence and notes

-   Auth.js configuration/strategy:
-   Files created:
-   Files modified:
-   Database migration changes:
-   Tests performed:
-   Blockers/known issues:

**Phase 4 acceptance:** Registration, login, logout, session handling,
and protected access must be verified.

------------------------------------------------------------------------

## Phase 5 -- Connect Frontend to Persistent User Data

**Goal:** Replace temporary task state with authenticated
database-backed data.

**Status:** Not started

### Checklist

-   [ ] Temporary task data is no longer the source of truth.
-   [ ] Authenticated user's tasks load from the backend.
-   [ ] Create task is connected to backend.
-   [ ] Edit task is connected to backend.
-   [ ] Delete task is connected to backend.
-   [ ] Status updates are persisted.
-   [ ] Priority updates are persisted.
-   [ ] Due dates are persisted.
-   [ ] Search works with saved data.
-   [ ] Filters work with saved data.
-   [ ] Dashboard statistics match saved tasks.
-   [ ] Refreshing the page preserves tasks.
-   [ ] Duplicate submissions are prevented while requests are pending.
-   [ ] Loading states work.
-   [ ] Empty states work.
-   [ ] Error states work.
-   [ ] User A cannot view User B's tasks.
-   [ ] User A cannot update or delete User B's tasks.
-   [ ] Multi-user behavior tested.

### Phase 5 evidence and notes

-   Files created:
-   Files modified:
-   User-data tests:
-   Persistence tests:
-   Commands/results:
-   Blockers/known issues:

**Phase 5 acceptance:** Full task workflows must use persistent data and
enforce user isolation.

------------------------------------------------------------------------

## Phase 6 -- Quality, Security, Accessibility, and Responsive Refinement

**Goal:** Refine the application and verify important quality
requirements.

**Status:** Not started

### Checklist

-   [ ] UI reviewed against `blueprint.md`.
-   [ ] Desktop layout tested.
-   [ ] Tablet layout tested.
-   [ ] Mobile layout tested.
-   [ ] Form labels are clear.
-   [ ] Keyboard navigation checked.
-   [ ] Focus states checked.
-   [ ] Color contrast reviewed.
-   [ ] Status and priority are not communicated by color alone.
-   [ ] Server-side validation reviewed.
-   [ ] Authorization reviewed for all protected task operations.
-   [ ] Error responses do not expose internal details.
-   [ ] Date and overdue-task behavior tested.
-   [ ] Loading states tested.
-   [ ] Empty states tested.
-   [ ] Success feedback tested.
-   [ ] Error feedback tested.
-   [ ] Unused code/dependencies reviewed safely.
-   [ ] No secrets are committed.
-   [ ] Main user journeys manually tested.
-   [ ] Lint command run.
-   [ ] Production build run.
-   [ ] Remaining limitations documented.

### Phase 6 evidence and notes

-   Devices/viewports tested:
-   Accessibility checks:
-   Security checks:
-   Commands/results:
-   Remaining issues:

**Phase 6 acceptance:** Core user journeys, responsive behavior,
security checks, and quality checks must be verified. Any uncompleted
checks must be listed.

------------------------------------------------------------------------

## Phase 7 -- Deployment and Release

**Goal:** Deploy the application and verify the production environment.

**Status:** Not started

### Checklist

-   [ ] Hosting provider selected with user approval.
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

-   Hosting provider:
-   Production URL:
-   Database provider:
-   Deployment date:
-   Tests performed:
-   Known issues:

**Phase 7 acceptance:** The deployed application, database,
authentication, and main user journeys must all be verified.

------------------------------------------------------------------------

# 3. Current Feature Inventory

Maintain this table as a quick view of the application's actual
functionality.

  Feature                        Status         Evidence / notes
  ------------------------------ -------------- ------------------
  Next.js project setup          Not assessed   
  Dashboard UI                   Not assessed   
  Sidebar navigation             Not assessed   
  Add task                       Not assessed   
  View task                      Not assessed   
  Edit task                      Not assessed   
  Delete task                    Not assessed   
  Change task status             Not assessed   
  Manage task priority           Not assessed   
  Set due date                   Not assessed   
  Search tasks                   Not assessed   
  Filter by status               Not assessed   
  Filter by priority             Not assessed   
  Dynamic dashboard statistics   Not assessed   
  PostgreSQL connection          Not assessed   
  Prisma schema and migrations   Not assessed   
  Backend task operations        Not assessed   
  Registration                   Not assessed   
  Login                          Not assessed   
  Logout                         Not assessed   
  Protected routes               Not assessed   
  User-specific task access      Not assessed   
  Persistent task storage        Not assessed   
  Responsive UI                  Not assessed   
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
