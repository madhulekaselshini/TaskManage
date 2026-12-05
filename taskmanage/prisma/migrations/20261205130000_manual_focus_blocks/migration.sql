ALTER TABLE "FocusSession"
ADD COLUMN "manualDate" DATE;

UPDATE "FocusSession"
SET "manualDate" = ("startedAt" + INTERVAL '5 hours 30 minutes')::date
WHERE "source" = 'MANUAL';

ALTER TABLE "FocusSession"
ADD CONSTRAINT "FocusSession_manualDate_check"
CHECK ("source" <> 'MANUAL' OR "manualDate" IS NOT NULL);

CREATE INDEX "FocusSession_userId_manualDate_idx"
ON "FocusSession"("userId", "manualDate");
