CREATE TYPE "FocusNotificationStatus" AS ENUM (
    'NOT_SCHEDULED',
    'PENDING',
    'PROCESSING',
    'SENT',
    'CANCELED',
    'FAILED'
);

ALTER TABLE "PushSubscription"
ADD COLUMN "taskRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "focusNotificationsEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "FocusSession"
ADD COLUMN "expectedCompletionAt" TIMESTAMP(3),
ADD COLUMN "notificationStatus" "FocusNotificationStatus" NOT NULL DEFAULT 'NOT_SCHEDULED',
ADD COLUMN "notificationSentAt" TIMESTAMP(3),
ADD COLUMN "notificationClaimedAt" TIMESTAMP(3),
ADD COLUMN "notificationAttempts" INTEGER NOT NULL DEFAULT 0;

UPDATE "FocusSession"
SET "expectedCompletionAt" = "activeSegmentStartedAt" +
    (("plannedDurationMinutes" * 60 - "elapsedSeconds") * INTERVAL '1 second')
WHERE "status" = 'RUNNING'
  AND "activeSegmentStartedAt" IS NOT NULL;

CREATE INDEX "FocusSession_notificationStatus_expectedCompletionAt_idx"
ON "FocusSession"("notificationStatus", "expectedCompletionAt");
