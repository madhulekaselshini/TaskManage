ALTER TABLE "Task"
ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "Task_deletedAt_idx"
ON "Task"("deletedAt");

CREATE INDEX "Task_userId_deletedAt_idx"
ON "Task"("userId", "deletedAt");
