WITH task_activity_matches AS (
  SELECT
    activity."id" AS "activityId",
    task."id" AS "taskId",
    ROW_NUMBER() OVER (
      PARTITION BY activity."id"
      ORDER BY task."createdAt" DESC, task."id"
    ) AS "matchRank"
  FROM "TaskActivity" AS activity
  JOIN "Task" AS task
    ON task."userId" = activity."userId"
   AND task."createdAt" <= activity."createdAt"
   AND (
     task."title" = activity."taskTitle"
     OR (
       activity."action" = 'TASK_CREATED'
       AND task."createdAt" = activity."createdAt"
     )
   )
  WHERE activity."taskId" IS NULL
)
UPDATE "TaskActivity" AS activity
SET "taskId" = matches."taskId"
FROM task_activity_matches AS matches
WHERE activity."id" = matches."activityId"
  AND matches."matchRank" = 1;

DELETE FROM "TaskActivity" AS activity
WHERE activity."taskId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "Task" AS task
    WHERE task."id" = activity."taskId"
  );

CREATE INDEX "TaskActivity_taskId_idx"
ON "TaskActivity"("taskId");

ALTER TABLE "TaskActivity"
ADD CONSTRAINT "TaskActivity_taskId_fkey"
FOREIGN KEY ("taskId") REFERENCES "Task"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
