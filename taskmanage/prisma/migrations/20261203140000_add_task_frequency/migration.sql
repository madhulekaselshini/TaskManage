CREATE TYPE "TaskFrequency" AS ENUM ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY');

ALTER TABLE "Task"
ADD COLUMN "frequency" "TaskFrequency" NOT NULL DEFAULT 'NONE';
