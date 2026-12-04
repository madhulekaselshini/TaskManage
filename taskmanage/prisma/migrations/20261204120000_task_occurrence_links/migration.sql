ALTER TABLE "Task"
ADD COLUMN "recurrenceParentId" TEXT;

CREATE INDEX "Task_recurrenceParentId_idx"
ON "Task"("recurrenceParentId");

ALTER TABLE "Task"
ADD CONSTRAINT "Task_recurrenceParentId_fkey"
FOREIGN KEY ("recurrenceParentId") REFERENCES "Task"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
