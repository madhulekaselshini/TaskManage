# TaskManage Project Audit and Roadmap

**Audit date:** 2026-11-30  
**Project status:** Partially complete  
**Current phase:** Phase 2 - PostgreSQL and Prisma Setup

**Phase 1 status:** Complete (2026-11-30)

## Project Idea

TaskManage is intended to be a full-stack personal task management application that allows users to:

- Register and log in
- Create, view, edit, and delete tasks
- Assign task status and priority
- Set optional due dates
- Search and filter tasks
- View dashboard statistics
- Keep tasks private to the authenticated owner
- Store task and account data in PostgreSQL

The fixed product stack is Next.js App Router, React, JavaScript, Tailwind CSS, PostgreSQL, Prisma, and Auth.js.

## Current Repository Structure

The repository contains:

- `taskmanage/app/page.js`
- `taskmanage/app/layout.js`
- `taskmanage/app/globals.css`
- `taskmanage/components/Sidebar.js`
- `taskmanage/components/StatCard.js`
- `taskmanage/components/TaskCard.js`
- `taskmanage/components/TaskForm.js`
- `taskmanage/components/TaskList.js`
- `taskmanage/lib/prisma.js`
- `taskmanage/prisma.config.js`
- `taskmanage/prisma/schema.prisma`
- `taskmanage/prisma/migrations/`
- `taskmanage/.env.example`
- `taskmanage/public/`
- `taskmanage/package.json`
- `project-docs/blueprint.md`
- `project-docs/build_guide.md`
- `project-docs/progress.md`
- `project-docs/project-audit-roadmap.md`

Supabase is the selected PostgreSQL host. Its project connection URI has not yet been configured, so the migration has not been applied.

## Verified Results

### Application startup

`npm run dev` was attempted. An existing Next.js development server was already running on port 3000 and returned HTTP 200.

### Lint

`npm run lint` passed.

### Production build

`npm run build` passed and generated the static `/` route.

### Environment

- Next.js: 16.4.6
- React: 19.3.0
- Tailwind CSS: 4.3.3
- JavaScript: Used
- TypeScript: Not used
- App Router: Used

## Existing Feature Inventory

| Feature | Status | Evidence |
|---|---|---|
| Next.js project setup | Complete | App Router, JavaScript, and Tailwind are configured |
| Dashboard UI | Complete | Dynamic task statistics and task cards |
| Sidebar navigation | Complete | Responsive in-page dashboard and status views with active state |
| Add task | Complete | In-memory form supports title, description, status, priority, and due date |
| View task | Complete | Cards display task details and readable due dates |
| Edit task | Complete | Full edit form with Save/Cancel and stable ID updates |
| Delete task | Complete | Confirmation before deleting the selected task by ID |
| Change task status | Complete | Edit form updates status and dashboard counts |
| Manage task priority | Complete | Edit form and priority filter work |
| Set due date | Complete | Optional create/edit date and overdue indication |
| Search tasks | Complete | Search covers title and description |
| Filter by status | Complete | Sidebar status views work |
| Filter by priority | Complete | Priority filter combines with search/status |
| Dynamic dashboard statistics | Complete | Total, Pending, In Progress, and Completed derive from state |
| PostgreSQL connection | In progress | Supabase selected; Session pooler template exists; project connection is not configured |
| Prisma schema and migrations | In progress | Schema validates; client and offline migration generated; migration not applied |
| Backend task operations | Not started | No route handlers or server actions exist |
| Registration | Not started | No registration page or backend exists |
| Login | Not started | No login page or auth provider exists |
| Logout | Not started | No logout behavior exists |
| Protected routes | Not started | No authentication middleware or layouts exist |
| User-specific task access | Not started | User/Task relation exists; authentication and ownership enforcement are not implemented |

## Remaining Findings and Risks

- Task state exists only in React memory and resets on refresh.
- Dashboard and task status navigation use in-page state rather than separate URL routes.
- Backend operations and authentication have not been implemented.
- A Supabase project connection is needed to apply the generated migration and verify queries.
- No automated tests are present.
- Phase 1 sample tasks and newly created tasks are temporary and are not persisted.

## Complete Project Todo List

### Phase 1 - Complete the frontend task experience

- [x] Add stable unique task IDs
- [x] Replace array-index task identity
- [x] Add task descriptions
- [x] Create reusable TaskCard, TaskForm, TaskList, and StatCard components
- [x] Replace the title-only `prompt()` editor with an edit form
- [x] Add title, description, status, priority, and due-date editing
- [x] Add form validation and Save/Cancel actions
- [x] Add delete confirmation
- [x] Add an empty task state
- [x] Add priority filtering
- [x] Combine search and filters
- [x] Add a clear-filters action
- [x] Add the In Progress dashboard count
- [x] Add consistent status and priority badges
- [x] Improve desktop, tablet, and mobile layouts
- [x] Add active navigation state
- [x] Add in-page navigation for dashboard and task status views
- [x] Verify console output, lint, build, and manual CRUD behavior

**Phase 1 verification:** `npm run lint` and `npm run build` passed. Browser checks covered create, edit, cancel, confirmed delete, validation, status/priority updates and derived counts, combined search and priority filtering, empty state, and mobile layout. Tasks remain in memory and reset on refresh as intended for this phase.

### Phase 2 - Supabase PostgreSQL and Prisma setup

- [ ] Create Supabase project and configure Session pooler URL
- [x] Install Prisma and Prisma Client
- [x] Create `.env.example`
- [x] Add a shared database utility
- [x] Create `User` and `Task` models
- [x] Add task status and priority enums
- [x] Configure cascade deletion and indexes
- [x] Generate initial migration SQL offline
- [ ] Apply migration to Supabase PostgreSQL
- [ ] Add safe seed data if needed
- [x] Verify Prisma client import
- [ ] Verify database queries against a live database

**Phase 2 status:** In progress. Prisma schema validation, Client generation, lint, build, and dependency audit pass. A Supabase project and Session pooler URL are still needed; setup instructions are in `taskmanage/README.md`.

### Phase 3 - Backend task operations

- [ ] Implement server-side task creation
- [ ] Implement authenticated task retrieval
- [ ] Implement single-task retrieval
- [ ] Implement task updates
- [ ] Implement task deletion
- [ ] Validate all server requests
- [ ] Implement server-side search and filtering
- [ ] Return safe HTTP errors
- [ ] Prevent cross-user operations
- [ ] Remove public development-only task access

### Phase 4 - Authentication

- [ ] Install and configure Auth.js
- [ ] Create registration page
- [ ] Create login page
- [ ] Implement password hashing
- [ ] Add logout
- [ ] Protect application routes
- [ ] Require authenticated sessions for task operations
- [ ] Add an account page
- [ ] Test unauthorized access
- [ ] Test session persistence

### Phase 5 - Connect frontend to persistent user data

- [ ] Replace React task state with database-backed data
- [ ] Connect task creation
- [ ] Connect task editing
- [ ] Connect task deletion
- [ ] Persist status and priority changes
- [ ] Persist due dates
- [ ] Connect search and filters
- [ ] Preserve tasks after refresh
- [ ] Add loading, error, and duplicate-submit states
- [ ] Verify dashboard counts against database records
- [ ] Test multi-user task isolation

### Phase 6 - Quality, accessibility, security, and responsive verification

- [ ] Add automated CRUD tests
- [ ] Add authentication tests
- [ ] Add ownership and authorization tests
- [ ] Test invalid input and server errors
- [ ] Add keyboard navigation
- [ ] Add form labels and accessibility feedback
- [ ] Test small, medium, and large screens
- [ ] Check browser console and key warnings
- [ ] Run lint and production build
- [ ] Review security and environment variables

### Phase 7 - Deployment and release

- [ ] Configure production environment variables
- [ ] Deploy PostgreSQL
- [ ] Run migrations in production
- [ ] Deploy the Next.js application
- [ ] Configure authentication URLs
- [ ] Verify registration, login, and task operations
- [ ] Configure monitoring and error logging
- [ ] Document deployment and local setup

## Recommended Next Feature

Continue Phase 2 by creating a Supabase project, configuring its Session pooler URI in the ignored `.env`, and applying the generated migration.

Phase 1 delivered the edit form with:

- Title
- Description
- Status
- Priority
- Due date
- Stable task ID
- Save and Cancel actions
- Invalid title validation
- Delete confirmation

## Future Status Tracking

Update these documents as work progresses:

- `project-docs/project-audit-roadmap.md` for the historical audit and overall roadmap
- `project-docs/progress.md` for detailed phase checklists and verified evidence
