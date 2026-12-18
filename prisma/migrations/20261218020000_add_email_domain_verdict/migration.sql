-- Cached third-party disposable-domain verdicts (lib/email-screening.ts).
-- Holds bare domains only, never addresses.
CREATE TABLE "EmailDomainVerdict" (
  "domain" TEXT NOT NULL,
  "disposable" BOOLEAN NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailDomainVerdict_pkey" PRIMARY KEY ("domain")
);
CREATE INDEX "EmailDomainVerdict_expiresAt_idx" ON "EmailDomainVerdict"("expiresAt");
ALTER TABLE "EmailDomainVerdict" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EmailDomainVerdict" FROM PUBLIC;
