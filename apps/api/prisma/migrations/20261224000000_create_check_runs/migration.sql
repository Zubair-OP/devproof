-- CreateEnum
CREATE TYPE "CheckResult" AS ENUM ('PASSED', 'FAILED', 'SYSTEM_ERROR');

-- DropIndex
DROP INDEX "Snippet_checkEnabled_lastCheckedAt_idx";

-- AlterTable
ALTER TABLE "Snippet" ADD COLUMN     "lastTriedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CheckRun" (
    "id" UUID NOT NULL,
    "snippetId" UUID NOT NULL,
    "runId" TEXT NOT NULL,
    "result" "CheckResult" NOT NULL,
    "output" TEXT,
    "errorMessage" TEXT,
    "nodeVersion" TEXT,
    "resolvedPackages" JSONB,
    "durationMs" INTEGER,
    "alertSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CheckRun_snippetId_createdAt_idx" ON "CheckRun"("snippetId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CheckRun_snippetId_runId_key" ON "CheckRun"("snippetId", "runId");

-- CreateIndex
CREATE INDEX "Snippet_checkEnabled_lastTriedAt_idx" ON "Snippet"("checkEnabled", "lastTriedAt");

-- AddForeignKey
ALTER TABLE "CheckRun" ADD CONSTRAINT "CheckRun_snippetId_fkey" FOREIGN KEY ("snippetId") REFERENCES "Snippet"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Row Level Security with no policies, the same as in the first migration.
ALTER TABLE "CheckRun" ENABLE ROW LEVEL SECURITY;
