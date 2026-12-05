ALTER TABLE "FocusSession"
DROP CONSTRAINT "FocusSession_plannedDurationMinutes_check";

ALTER TABLE "FocusSession"
ADD CONSTRAINT "FocusSession_plannedDurationMinutes_check"
CHECK ("plannedDurationMinutes" BETWEEN 1 AND 1440);

CREATE TYPE "FocusSessionSource" AS ENUM ('TIMER', 'MANUAL');

ALTER TABLE "FocusSession"
ADD COLUMN "source" "FocusSessionSource" NOT NULL DEFAULT 'TIMER';
