ALTER TABLE "User"
ADD COLUMN "preferredFocusDurationMinutes" INTEGER;

ALTER TABLE "User"
ADD CONSTRAINT "User_preferredFocusDurationMinutes_check"
CHECK (
    "preferredFocusDurationMinutes" IS NULL OR
    "preferredFocusDurationMinutes" BETWEEN 5 AND 240
);

CREATE TYPE "FocusSessionStatus" AS ENUM ('RUNNING', 'PAUSED', 'FINISHED');

CREATE TABLE "FocusSession" (
    "id" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "plannedDurationMinutes" INTEGER NOT NULL,
    "elapsedSeconds" INTEGER NOT NULL DEFAULT 0,
    "activeSegmentStartedAt" TIMESTAMP(3),
    "status" "FocusSessionStatus" NOT NULL DEFAULT 'RUNNING',
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "FocusSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FocusSession_plannedDurationMinutes_check"
        CHECK ("plannedDurationMinutes" BETWEEN 5 AND 240),
    CONSTRAINT "FocusSession_elapsedSeconds_check"
        CHECK ("elapsedSeconds" >= 0 AND "elapsedSeconds" <= "plannedDurationMinutes" * 60)
);

CREATE INDEX "FocusSession_userId_startedAt_idx"
ON "FocusSession"("userId", "startedAt");

CREATE INDEX "FocusSession_userId_status_idx"
ON "FocusSession"("userId", "status");

ALTER TABLE "FocusSession"
ADD CONSTRAINT "FocusSession_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
