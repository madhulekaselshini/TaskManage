ALTER TABLE "TaskActivity" ADD COLUMN "taskId" TEXT;

CREATE INDEX "TaskActivity_userId_taskId_action_createdAt_idx"
ON "TaskActivity"("userId", "taskId", "action", "createdAt");
