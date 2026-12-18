/*
# Stratus defensive console: cloud identity posture schema

1. Plain-English summary
This creates the storage for a defensive cloud-identity analysis console. It holds
a snapshot of an identity environment (users, service principals, roles, role
assignments, Conditional Access policies, OAuth consent grants, and audit log
events) plus the findings, attack-paths, and detections the app computes from
that snapshot. The app is read-only with respect to the cloud environment;
everything here is analysis data for the console.

2. New Tables
- `scans`           : one row per environment snapshot/import.
- `principals`      : users, service principals, groups, roles in the environment.
- `role_assignments`: which principal has which role, on what scope (Entra/AWS).
- `trust_edges`     : trust relationships (role trust policies, cross-tenant access).
- `ca_policies`     : Conditional Access policies as captured.
- `consent_grants`  : OAuth consent grants (app, scopes, principal, flags).
- `audit_events`    : audit log events (device-code flow, consent, credential adds...).
- `findings`        : posture findings with severity, evidence, remediation.
- `attack_paths`    : computed principal-to-admin paths (ordered node refs).
- `detections`      : classified detections derived from audit events.

3. Columns of note
- `principals.risk_factors` (jsonb): risk signals (legacy auth enabled, etc).
- `ca_policies.raw_json` (jsonb): exact captured policy for full fidelity.
- `findings.evidence` (jsonb): machine-checkable evidence refs, not prose.
- `attack_paths.hops` (jsonb): ordered array of principal/edge refs.

4. Security
- RLS enabled on every table.
- Single-tenant tool, no sign-in: policies target `anon, authenticated`.
- `USING (true)` is intentional: this data is the console's own analysis set,
  non-secret by design (no credentials, tokens, or secrets are stored).
- All CRUD granted to anon + authenticated, scoped by the same policies.
*/

-- ============ scans ============
CREATE TABLE IF NOT EXISTS scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_label text NOT NULL,
  cloud text NOT NULL CHECK (cloud IN ('entra','aws','both')),
  captured_at timestamptz NOT NULL DEFAULT now(),
  captured_by text NOT NULL DEFAULT 'console',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ principals ============
CREATE TABLE IF NOT EXISTS principals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  ref text NOT NULL,
  display_name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('user','service_principal','group','role','application')),
  tenant text NOT NULL,
  is_privileged boolean NOT NULL DEFAULT false,
  legacy_auth_enabled boolean NOT NULL DEFAULT false,
  mfa_registered boolean,
  risk_factors jsonb NOT NULL DEFAULT '[]'::jsonb,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_principals_scan ON principals(scan_id);

-- ============ role_assignments ============
CREATE TABLE IF NOT EXISTS role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  principal_ref text NOT NULL,
  role_name text NOT NULL,
  scope text NOT NULL,
  created_at_env timestamptz,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_role_assignments_scan ON role_assignments(scan_id);

-- ============ trust_edges ============
CREATE TABLE IF NOT EXISTS trust_edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  src_ref text NOT NULL,
  dst_ref text NOT NULL,
  edge_kind text NOT NULL,
  requires_mfa boolean NOT NULL DEFAULT false,
  requires_external_id boolean NOT NULL DEFAULT false,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_trust_edges_scan ON trust_edges(scan_id);

-- ============ ca_policies ============
CREATE TABLE IF NOT EXISTS ca_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  policy_id text NOT NULL,
  display_name text NOT NULL,
  state text NOT NULL CHECK (state IN ('enabled','disabled','enabledForReporting')),
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  grant_controls jsonb NOT NULL DEFAULT '[]'::jsonb,
  scope_users jsonb NOT NULL DEFAULT '[{"type":"all"}]'::jsonb,
  scope_apps jsonb NOT NULL DEFAULT '[{"type":"all"}]'::jsonb,
  raw_json jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_ca_policies_scan ON ca_policies(scan_id);

-- ============ consent_grants ============
CREATE TABLE IF NOT EXISTS consent_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  app_id text NOT NULL,
  app_display_name text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  consented_by text NOT NULL,
  is_admin_consent boolean NOT NULL DEFAULT false,
  is_multi_tenant boolean NOT NULL DEFAULT false,
  granted_at timestamptz,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_consent_grants_scan ON consent_grants(scan_id);

-- ============ audit_events ============
CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  occurred_at timestamptz NOT NULL,
  actor text NOT NULL,
  activity text NOT NULL,
  category text NOT NULL,
  target text NOT NULL DEFAULT '',
  result text NOT NULL DEFAULT 'success',
  raw_json jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_audit_events_scan ON audit_events(scan_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_time ON audit_events(occurred_at);

-- ============ findings ============
CREATE TABLE IF NOT EXISTS findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  title text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('critical','high','medium','low','info')),
  category text NOT NULL,
  target_ref text NOT NULL DEFAULT '',
  description text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  remediation text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_findings_scan ON findings(scan_id);

-- ============ attack_paths ============
CREATE TABLE IF NOT EXISTS attack_paths (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  source_ref text NOT NULL,
  target_ref text NOT NULL,
  hops jsonb NOT NULL,
  length int NOT NULL,
  reversible boolean NOT NULL DEFAULT true,
  blocked_by jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_attack_paths_scan ON attack_paths(scan_id);

-- ============ detections ============
CREATE TABLE IF NOT EXISTS detections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  event_id uuid REFERENCES audit_events(id) ON DELETE SET NULL,
  kind text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('critical','high','medium','low','info')),
  principal text NOT NULL DEFAULT '',
  summary text NOT NULL,
  detected_at timestamptz NOT NULL,
  triage_status text NOT NULL DEFAULT 'new' CHECK (triage_status IN ('new','investigating','contained','false_positive')),
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_detections_scan ON detections(scan_id);

-- ============ RLS ============
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE trust_edges ENABLE ROW LEVEL SECURITY;
ALTER TABLE ca_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attack_paths ENABLE ROW LEVEL SECURITY;
ALTER TABLE detections ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON scans, principals, role_assignments, trust_edges, ca_policies, consent_grants, audit_events, findings, attack_paths, detections TO anon, authenticated;

DROP POLICY IF EXISTS "scans read" ON scans;
CREATE POLICY "scans read" ON scans FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "scans write" ON scans;
CREATE POLICY "scans write" ON scans FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "scans update" ON scans;
CREATE POLICY "scans update" ON scans FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "scans delete" ON scans;
CREATE POLICY "scans delete" ON scans FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "principals read" ON principals;
CREATE POLICY "principals read" ON principals FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "principals write" ON principals;
CREATE POLICY "principals write" ON principals FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "principals update" ON principals;
CREATE POLICY "principals update" ON principals FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "principals delete" ON principals;
CREATE POLICY "principals delete" ON principals FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "role_assignments read" ON role_assignments;
CREATE POLICY "role_assignments read" ON role_assignments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "role_assignments write" ON role_assignments;
CREATE POLICY "role_assignments write" ON role_assignments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "role_assignments update" ON role_assignments;
CREATE POLICY "role_assignments update" ON role_assignments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "role_assignments delete" ON role_assignments;
CREATE POLICY "role_assignments delete" ON role_assignments FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "trust_edges read" ON trust_edges;
CREATE POLICY "trust_edges read" ON trust_edges FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "trust_edges write" ON trust_edges;
CREATE POLICY "trust_edges write" ON trust_edges FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "trust_edges update" ON trust_edges;
CREATE POLICY "trust_edges update" ON trust_edges FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "trust_edges delete" ON trust_edges;
CREATE POLICY "trust_edges delete" ON trust_edges FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "ca_policies read" ON ca_policies;
CREATE POLICY "ca_policies read" ON ca_policies FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ca_policies write" ON ca_policies;
CREATE POLICY "ca_policies write" ON ca_policies FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "ca_policies update" ON ca_policies;
CREATE POLICY "ca_policies update" ON ca_policies FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "ca_policies delete" ON ca_policies;
CREATE POLICY "ca_policies delete" ON ca_policies FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "consent_grants read" ON consent_grants;
CREATE POLICY "consent_grants read" ON consent_grants FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "consent_grants write" ON consent_grants;
CREATE POLICY "consent_grants write" ON consent_grants FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "consent_grants update" ON consent_grants;
CREATE POLICY "consent_grants update" ON consent_grants FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "consent_grants delete" ON consent_grants;
CREATE POLICY "consent_grants delete" ON consent_grants FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "audit_events read" ON audit_events;
CREATE POLICY "audit_events read" ON audit_events FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "audit_events write" ON audit_events;
CREATE POLICY "audit_events write" ON audit_events FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "audit_events update" ON audit_events;
CREATE POLICY "audit_events update" ON audit_events FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "audit_events delete" ON audit_events;
CREATE POLICY "audit_events delete" ON audit_events FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "findings read" ON findings;
CREATE POLICY "findings read" ON findings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "findings write" ON findings;
CREATE POLICY "findings write" ON findings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "findings update" ON findings;
CREATE POLICY "findings update" ON findings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "findings delete" ON findings;
CREATE POLICY "findings delete" ON findings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "attack_paths read" ON attack_paths;
CREATE POLICY "attack_paths read" ON attack_paths FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "attack_paths write" ON attack_paths;
CREATE POLICY "attack_paths write" ON attack_paths FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "attack_paths update" ON attack_paths;
CREATE POLICY "attack_paths update" ON attack_paths FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "attack_paths delete" ON attack_paths;
CREATE POLICY "attack_paths delete" ON attack_paths FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "detections read" ON detections;
CREATE POLICY "detections read" ON detections FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "detections write" ON detections;
CREATE POLICY "detections write" ON detections FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "detections update" ON detections;
CREATE POLICY "detections update" ON detections FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "detections delete" ON detections;
CREATE POLICY "detections delete" ON detections FOR DELETE TO anon, authenticated USING (true);
