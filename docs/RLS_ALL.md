```
--  ───────────────────────────────────────────────────────────────
-- ─── 1. GLOBAL LOCKDOWN ───
-- ───────────────────────────────────────────────────────────────
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."User" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Subscription" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Organization" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."OrganizationMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrganizationMember" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."Workspace" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Workspace" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."WorkspaceMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."WorkspaceMember" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."OrganizationInvite" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."OrganizationInvite" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."ContactRateLimit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ContactRateLimit" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."RateLimit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."RateLimit" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."EmailDomainVerdict" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."EmailDomainVerdict" FORCE ROW LEVEL SECURITY;

--  ───────────────────────────────────────────────────────────────
-- ─── 2. SERVICE ROLE BYPASS ───
-- ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.define_service_role_policy(table_name text)
RETURNS void AS $$
BEGIN
  EXECUTE format('DROP POLICY IF EXISTS "Service role bypass" ON public.%I', table_name);
  EXECUTE format('CREATE POLICY "Service role bypass" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)', table_name);
END;
$$ LANGUAGE plpgsql;

SELECT public.define_service_role_policy('User');
SELECT public.define_service_role_policy('Subscription');
SELECT public.define_service_role_policy('Organization');
SELECT public.define_service_role_policy('OrganizationMember');
SELECT public.define_service_role_policy('Workspace');
SELECT public.define_service_role_policy('WorkspaceMember');
SELECT public.define_service_role_policy('OrganizationInvite');
SELECT public.define_service_role_policy('ContactRateLimit');
SELECT public.define_service_role_policy('RateLimit');
SELECT public.define_service_role_policy('EmailDomainVerdict');

--  ───────────────────────────────────────────────────────────────
-- ─── 3. USER TABLE ───
-- ───────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Users can view and edit own profile" ON public."User";
CREATE POLICY "Users can view and edit own profile"
ON public."User" FOR ALL TO authenticated
USING (id = (SELECT auth.uid()::text))
WITH CHECK (id = (SELECT auth.uid()::text));

--  ───────────────────────────────────────────────────────────────
-- ─── 4. MULTI-TENANT ISOLATION (Org-Scoped) ───
-- ───────────────────────────────────────────────────────────────

-- ORGANIZATION
DROP POLICY IF EXISTS "Org: select by membership" ON public."Organization";
CREATE POLICY "Org: select by membership"
ON public."Organization" FOR SELECT TO authenticated
USING (id IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text)));

DROP POLICY IF EXISTS "Org: update by admin/owner" ON public."Organization";
CREATE POLICY "Org: update by admin/owner"
ON public."Organization" FOR UPDATE TO authenticated
USING (id IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text) AND m.role IN ('ADMIN', 'OWNER')));

-- ORGANIZATION MEMBERS
DROP POLICY IF EXISTS "OrgMember: select members in same org" ON public."OrganizationMember";
CREATE POLICY "OrgMember: select members in same org"
ON public."OrganizationMember" FOR SELECT TO authenticated
USING ("organizationId" IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text)));

-- WORKSPACES
DROP POLICY IF EXISTS "Workspace: select by org membership" ON public."Workspace";
CREATE POLICY "Workspace: select by org membership"
ON public."Workspace" FOR SELECT TO authenticated
USING ("organizationId" IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text)));

-- WORKSPACE MEMBERS (per-workspace access grants)
-- Note: RLS here only enforces the multi-tenant boundary (same org can read the
-- grant rows). The finer-grained rule -- who may actually WRITE a grant, and the
-- "you can only grant what you yourself can access" invariant -- is enforced in
-- application code (WorkspaceAccessService), same as every other write path in
-- this schema, which goes through the service role.
DROP POLICY IF EXISTS "WorkspaceMember: select by org membership" ON public."WorkspaceMember";
CREATE POLICY "WorkspaceMember: select by org membership"
ON public."WorkspaceMember" FOR SELECT TO authenticated
USING ("workspaceId" IN (SELECT w.id FROM public."Workspace" w WHERE w."organizationId" IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text))));

-- SUBSCRIPTIONS
DROP POLICY IF EXISTS "Subscription: select by org membership" ON public."Subscription";
CREATE POLICY "Subscription: select by org membership"
ON public."Subscription" FOR SELECT TO authenticated
USING ("organizationId" IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text)));

-- INVITES
DROP POLICY IF EXISTS "Invite: select by org admin or recipient" ON public."OrganizationInvite";
CREATE POLICY "Invite: select by org admin or recipient"
ON public."OrganizationInvite" FOR SELECT TO authenticated
USING ("organizationId" IN (SELECT m."organizationId" FROM public."OrganizationMember" m WHERE m."userId" = (SELECT auth.uid()::text) AND m.role IN ('ADMIN', 'OWNER')) OR email = (SELECT auth.jwt() ->> 'email'));

--  ───────────────────────────────────────────────────────────────
-- ─── 5. RATE-LIMIT COUNTERS (server-only) ───
-- ───────────────────────────────────────────────────────────────
-- Hashed, short-lived counters written only by the server through Prisma:
-- ContactRateLimit (contact form) and RateLimit (invites, sign-in).
-- No client policies on purpose. The migrations revoke PUBLIC, but Supabase
-- grants anon and authenticated directly, so revoke those too.
REVOKE ALL ON TABLE public."ContactRateLimit" FROM anon;
REVOKE ALL ON TABLE public."ContactRateLimit" FROM authenticated;
REVOKE ALL ON TABLE public."RateLimit" FROM anon;
REVOKE ALL ON TABLE public."RateLimit" FROM authenticated;

--  ───────────────────────────────────────────────────────────────
-- ─── 6. PRISMA MIGRATIONS PROTECTION ───
-- ───────────────────────────────────────────────────────────────

-- Enable RLS and Force it
ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."_prisma_migrations" FORCE ROW LEVEL SECURITY;

-- Remove public access
REVOKE ALL ON TABLE public."_prisma_migrations" FROM anon;
REVOKE ALL ON TABLE public."_prisma_migrations" FROM authenticated;

-- Internal access only
GRANT ALL ON TABLE public."_prisma_migrations" TO postgres;
GRANT ALL ON TABLE public."_prisma_migrations" TO service_role;

-- RLS ENDS
-- ------------------------------------------------------

-- When logged in as a test user (via Supabase SQL editor)
SELECT * FROM "User" WHERE id::uuid = auth.uid();

-- Should be empty unless using service_role
SELECT * FROM "User" LIMIT 10;
```