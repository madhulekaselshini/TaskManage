ALTER TABLE "User"
  ADD COLUMN "totalXp" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "level" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "rankTitle" TEXT NOT NULL DEFAULT 'Novice',
  ADD COLUMN "currentStreak" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "longestStreak" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Project"
  ADD COLUMN "completionXpAwarded" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "completionXp" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "FocusSession"
  ADD COLUMN "xpAwarded" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "TaskCompletionLog" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "taskTitle" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completionDate" DATE NOT NULL,
  "baseXp" INTEGER NOT NULL,
  "streakMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "xpAwarded" INTEGER NOT NULL,
  "reversedAt" TIMESTAMP(3),
  "userId" TEXT NOT NULL,
  CONSTRAINT "TaskCompletionLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskCompletionLog_userId_completionDate_idx"
  ON "TaskCompletionLog"("userId", "completionDate");
CREATE INDEX "TaskCompletionLog_userId_taskId_completedAt_idx"
  ON "TaskCompletionLog"("userId", "taskId", "completedAt");
CREATE INDEX "TaskCompletionLog_userId_taskId_reversedAt_idx"
  ON "TaskCompletionLog"("userId", "taskId", "reversedAt");
CREATE INDEX "TaskCompletionLog_userId_reversedAt_idx"
  ON "TaskCompletionLog"("userId", "reversedAt");
ALTER TABLE "TaskCompletionLog"
  ADD CONSTRAINT "TaskCompletionLog_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "TaskCompletionLog" (
  "id", "taskId", "taskTitle", "completedAt", "completionDate",
  "baseXp", "streakMultiplier", "xpAwarded", "userId"
)
SELECT
  'legacy_' || md5(task."id" || task."completedAt"::text),
  task."id",
  task."title",
  task."completedAt",
  ((task."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE user_row."timeZone")::date,
  CASE task."difficulty"::text
    WHEN 'EASY' THEN 10
    WHEN 'MEDIUM' THEN 20
    WHEN 'HARD' THEN 30
    ELSE CASE task."priority"::text WHEN 'LOW' THEN 10 WHEN 'HIGH' THEN 30 ELSE 20 END
  END,
  1,
  CASE task."difficulty"::text
    WHEN 'EASY' THEN 10
    WHEN 'MEDIUM' THEN 20
    WHEN 'HARD' THEN 30
    ELSE CASE task."priority"::text WHEN 'LOW' THEN 10 WHEN 'HIGH' THEN 30 ELSE 20 END
  END,
  task."userId"
FROM "Task" task
JOIN "User" user_row ON user_row."id" = task."userId"
WHERE task."status" = 'COMPLETED' AND task."completedAt" IS NOT NULL;

WITH xp_totals AS (
  SELECT "userId", SUM("xpAwarded")::integer AS xp
  FROM "TaskCompletionLog"
  GROUP BY "userId"
), levels AS (
  SELECT "userId", xp, FLOOR((SQRT(1 + (8.0 * xp / 100)) - 1) / 2)::integer + 1 AS level
  FROM xp_totals
)
UPDATE "User" user_row
SET "totalXp" = levels.xp,
    "level" = levels.level,
    "rankTitle" = CASE
      WHEN levels.level >= 75 THEN 'Legend'
      WHEN levels.level >= 50 THEN 'Champion'
      WHEN levels.level >= 35 THEN 'Master'
      WHEN levels.level >= 20 THEN 'Expert'
      WHEN levels.level >= 10 THEN 'Achiever'
      WHEN levels.level >= 5 THEN 'Apprentice'
      ELSE 'Novice'
    END
FROM levels
WHERE user_row."id" = levels."userId";

CREATE TABLE "UserAchievement" (
  "id" TEXT NOT NULL,
  "achievementKey" TEXT NOT NULL,
  "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rewardXp" INTEGER NOT NULL DEFAULT 0,
  "userId" TEXT NOT NULL,
  CONSTRAINT "UserAchievement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserAchievement_userId_achievementKey_key"
  ON "UserAchievement"("userId", "achievementKey");
CREATE INDEX "UserAchievement_userId_unlockedAt_idx"
  ON "UserAchievement"("userId", "unlockedAt");
ALTER TABLE "UserAchievement"
  ADD CONSTRAINT "UserAchievement_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
