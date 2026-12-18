export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type Principal = {
  id: string;
  scan_id: string;
  ref: string;
  display_name: string;
  kind: 'user' | 'service_principal' | 'group' | 'role' | 'application';
  tenant: string;
  is_privileged: boolean;
  legacy_auth_enabled: boolean;
  mfa_registered: boolean | null;
  risk_factors: string[];
  attrs: Record<string, unknown>;
};

export type RoleAssignment = {
  id: string;
  scan_id: string;
  principal_ref: string;
  role_name: string;
  scope: string;
  created_at_env: string | null;
  attrs: Record<string, unknown>;
};

export type TrustEdge = {
  id: string;
  scan_id: string;
  src_ref: string;
  dst_ref: string;
  edge_kind: 'assume_role' | 'app_role' | 'owner' | 'consent' | 'credential';
  requires_mfa: boolean;
  requires_external_id: boolean;
  attrs: Record<string, unknown>;
};

export type CaPolicy = {
  id: string;
  scan_id: string;
  policy_id: string;
  display_name: string;
  state: 'enabled' | 'disabled' | 'enabledForReporting';
  conditions: {
    platforms?: string;
    devices?: string;
    locations?: string;
    client_apps?: string[];
    legacy_clients_excluded?: boolean;
    legacy_clients_targeted?: boolean;
    cloud_apps?: string[];
  };
  grant_controls: string[];
  scope_users: Array<{ type: string; exclusions?: string[] }>;
  scope_apps: Array<{ type: string }>;
  raw_json: Record<string, unknown>;
};

export type ConsentGrant = {
  id: string;
  scan_id: string;
  app_id: string;
  app_display_name: string;
  scopes: string[];
  consented_by: string;
  is_admin_consent: boolean;
  is_multi_tenant: boolean;
  granted_at: string | null;
  attrs: Record<string, unknown>;
};

export type AuditEvent = {
  id: string;
  scan_id: string;
  occurred_at: string;
  actor: string;
  activity: string;
  category: string;
  target: string;
  result: string;
  raw_json: Record<string, unknown>;
};

export type Finding = {
  id: string;
  scan_id: string;
  title: string;
  severity: Severity;
  category: 'posture' | 'ca' | 'consent' | 'detection';
  target_ref: string;
  description: string;
  evidence: string[];
  remediation: string;
  status: 'open' | 'acknowledged' | 'resolved';
  created_at: string;
};

export type AttackPath = {
  id: string;
  scan_id: string;
  source_ref: string;
  target_ref: string;
  hops: Array<{ ref: string; edge: string; note: string }>;
  length: number;
  reversible: boolean;
  blocked_by: string[];
};

export type Detection = {
  id: string;
  scan_id: string;
  event_id: string | null;
  kind: string;
  severity: Severity;
  principal: string;
  summary: string;
  detected_at: string;
  triage_status: 'new' | 'investigating' | 'contained' | 'false_positive';
  attrs: Record<string, unknown>;
};

export type Scan = {
  id: string;
  tenant_label: string;
  cloud: 'entra' | 'aws' | 'both';
  captured_at: string;
  captured_by: string;
  notes: string;
};

export type EnvironmentData = {
  scan: Scan;
  principals: Principal[];
  roleAssignments: RoleAssignment[];
  trustEdges: TrustEdge[];
  caPolicies: CaPolicy[];
  consentGrants: ConsentGrant[];
  auditEvents: AuditEvent[];
  findings: Finding[];
  attackPaths: AttackPath[];
  detections: Detection[];
};

export const severityOrder: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};
