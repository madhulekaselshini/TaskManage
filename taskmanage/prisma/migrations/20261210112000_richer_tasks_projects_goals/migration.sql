ALTER TYPE "TaskFrequency" ADD VALUE 'CUSTOM';

CREATE TYPE "TaskDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

CREATE TYPE "ProjectKind" AS ENUM ('PROJECT', 'CHALLENGE');

CREATE TYPE "GoalStatus" AS ENUM ('ACTIVE', 'ACHIEVED', 'PAUSED');

ALTER TYPE "TaskActivityAction" ADD VALUE 'TASK_ARCHIVED';
ALTER TYPE "TaskActivityAction" ADD VALUE 'TASK_UNARCHIVED';

CREATE TABLE "Goal" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "outcomeDescription" TEXT,
    "targetDate" DATE,
    "status" "GoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "color" TEXT NOT NULL DEFAULT 'violet',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Goal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "kind" "ProjectKind" NOT NULL DEFAULT 'PROJECT',
    "startDate" DATE,
    "endDate" DATE,
    "targetCompletionPct" INTEGER NOT NULL DEFAULT 100,
    "color" TEXT NOT NULL DEFAULT 'blue',
    "icon" TEXT NOT NULL DEFAULT 'folder',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "goalId" TEXT,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Project_targetCompletionPct_check"
        CHECK ("targetCompletionPct" BETWEEN 1 AND 100)
);

CREATE TABLE "SavedFilterView" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "SavedFilterView_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Task"
ADD COLUMN "recurrenceWeekdays" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "difficulty" "TaskDifficulty",
ADD COLUMN "targetValue" DOUBLE PRECISION,
ADD COLUMN "unit" TEXT,
ADD COLUMN "note" TEXT,
ADD COLUMN "mood" INTEGER,
ADD COLUMN "projectId" TEXT,
ADD COLUMN "goalId" TEXT;

ALTER TABLE "Task"
ADD CONSTRAINT "Task_mood_check"
CHECK ("mood" IS NULL OR ("mood" BETWEEN 1 AND 5));

ALTER TABLE "FocusSession"
ADD COLUMN "taskId" TEXT,
ADD COLUMN "projectId" TEXT;

CREATE INDEX "Task_userId_archived_deletedAt_idx" ON "Task"("userId", "archived", "deletedAt");
CREATE INDEX "Task_projectId_idx" ON "Task"("projectId");
CREATE INDEX "Task_goalId_idx" ON "Task"("goalId");
CREATE INDEX "Project_userId_archived_idx" ON "Project"("userId", "archived");
CREATE INDEX "Project_goalId_idx" ON "Project"("goalId");
CREATE INDEX "Goal_userId_status_idx" ON "Goal"("userId", "status");
CREATE INDEX "SavedFilterView_userId_createdAt_idx" ON "SavedFilterView"("userId", "createdAt");
CREATE INDEX "FocusSession_userId_taskId_idx" ON "FocusSession"("userId", "taskId");
CREATE INDEX "FocusSession_userId_projectId_idx" ON "FocusSession"("userId", "projectId");

ALTER TABLE "Task"
ADD CONSTRAINT "Task_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Task"
ADD CONSTRAINT "Task_goalId_fkey"
FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Project"
ADD CONSTRAINT "Project_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Project"
ADD CONSTRAINT "Project_goalId_fkey"
FOREIGN KEY ("goalId") REFERENCES "Goal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Goal"
ADD CONSTRAINT "Goal_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SavedFilterView"
ADD CONSTRAINT "SavedFilterView_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FocusSession"
ADD CONSTRAINT "FocusSession_taskId_fkey"
FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FocusSession"
ADD CONSTRAINT "FocusSession_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
