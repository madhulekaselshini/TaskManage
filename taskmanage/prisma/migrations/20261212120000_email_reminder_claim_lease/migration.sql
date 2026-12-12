ALTER TABLE "Task"
ADD COLUMN "emailReminderClaimToken" TEXT,
ADD COLUMN "emailReminderClaimedAt" TIMESTAMP(3);
