CREATE TYPE "TaskActivityAction" AS ENUM (
    'TASK_CREATED',
    'TASK_UPDATED',
    'TASK_COMPLETED',
    'TASK_REOPENED',
    'TASK_DELETED',
    'NEXT_OCCURRENCE_CREATED'
);

CREATE TABLE "TaskActivity" (
    "id" TEXT NOT NULL,
    "action" "TaskActivityAction" NOT NULL,
    "taskTitle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "TaskActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskActivity_userId_createdAt_idx"
ON "TaskActivity"("userId", "createdAt");

ALTER TABLE "TaskActivity"
ADD CONSTRAINT "TaskActivity_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
