ALTER TABLE "User"
  ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "avatarColor" TEXT NOT NULL DEFAULT 'blue';

UPDATE "User" SET "onboardingCompleted" = true;
