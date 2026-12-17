-- Only keyed hashes and short-lived counters are stored, not contact messages.
CREATE TABLE "ContactRateLimit" (
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ContactRateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "ContactRateLimit_expiresAt_idx" ON "ContactRateLimit"("expiresAt");
ALTER TABLE "ContactRateLimit" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "ContactRateLimit" FROM PUBLIC;
