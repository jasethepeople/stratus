export type SnapshotPayload = {
  tenant_label: string;
  cloud: 'entra' | 'aws' | 'both';
  captured_at?: string;
  notes?: string;
  principals: Array<{
    ref: string;
    display_name: string;
    kind: 'user' | 'service_principal' | 'group' | 'role' | 'application';
    is_privileged?: boolean;
    legacy_auth_enabled?: boolean;
    mfa_registered?: boolean | null;
    risk_factors?: string[];
    attrs?: Record<string, unknown>;
  }>;
  role_assignments?: Array<{
    principal_ref: string;
    role_name: string;
    scope: string;
    created_at_env?: string | null;
    attrs?: Record<string, unknown>;
  }>;
  trust_edges?: Array<{
    src_ref: string;
    dst_ref: string;
    edge_kind: 'assume_role' | 'app_role' | 'owner' | 'consent' | 'credential';
    requires_mfa?: boolean;
    requires_external_id?: boolean;
    attrs?: Record<string, unknown>;
  }>;
  ca_policies?: Array<{
    policy_id: string;
    display_name: string;
    state: 'enabled' | 'disabled' | 'enabledForReporting';
    conditions?: Record<string, unknown>;
    grant_controls?: string[];
    scope_users?: Array<{ type: string; exclusions?: string[] }>;
    scope_apps?: Array<{ type: string }>;
    raw_json?: Record<string, unknown>;
  }>;
  consent_grants?: Array<{
    app_id: string;
    app_display_name: string;
    scopes?: string[];
    consented_by: string;
    is_admin_consent?: boolean;
    is_multi_tenant?: boolean;
    granted_at?: string | null;
    attrs?: Record<string, unknown>;
  }>;
  audit_events?: Array<{
    occurred_at: string;
    actor: string;
    activity: string;
    category: string;
    target?: string;
    result?: string;
    raw_json?: Record<string, unknown>;
  }>;
  findings?: Array<{
    title: string;
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    category: string;
    target_ref?: string;
    description: string;
    evidence?: string[];
    remediation?: string;
  }>;
  attack_paths?: Array<{
    source_ref: string;
    target_ref: string;
    hops: Array<{ ref: string; edge: string; note: string }>;
    reversible?: boolean;
    blocked_by?: string[];
  }>;
  detections?: Array<{
    kind: string;
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    principal?: string;
    summary: string;
    detected_at: string;
    triage_status?: 'new' | 'investigating' | 'contained' | 'false_positive';
    attrs?: Record<string, unknown>;
  }>;
};

const principalKinds = new Set(['user', 'service_principal', 'group', 'role', 'application']);
const edgeKinds = new Set(['assume_role', 'app_role', 'owner', 'consent', 'credential']);
const caStates = new Set(['enabled', 'disabled', 'enabledForReporting']);
const severities = new Set(['critical', 'high', 'medium', 'low', 'info']);
const triage = new Set(['new', 'investigating', 'contained', 'false_positive']);

export function validateSnapshot(raw: unknown): { ok: true; value: SnapshotPayload } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: ['Root must be a JSON object.'] };
  }
  const o = raw as Record<string, unknown>;

  if (typeof o.tenant_label !== 'string' || !o.tenant_label.trim()) {
    errors.push('tenant_label: required, non-empty string.');
  }
  if (o.cloud !== 'entra' && o.cloud !== 'aws' && o.cloud !== 'both') {
    errors.push('cloud: must be "entra", "aws", or "both".');
  }
  if (o.captured_at !== undefined && Number.isNaN(Date.parse(o.captured_at as string))) {
    errors.push('captured_at: must be an ISO date string.');
  }

  if (!Array.isArray(o.principals) || o.principals.length === 0) {
    errors.push('principals: required, non-empty array.');
  } else {
    const refs = new Set<string>();
    (o.principals as Array<Record<string, unknown>>).forEach((p, i) => {
      if (typeof p.ref !== 'string' || !p.ref) errors.push(`principals[${i}].ref: required string.`);
      else if (refs.has(p.ref)) errors.push(`principals[${i}].ref: duplicate ref "${p.ref}".`);
      else refs.add(p.ref);
      if (typeof p.display_name !== 'string' || !p.display_name) errors.push(`principals[${i}].display_name: required string.`);
      if (!principalKinds.has(p.kind as string)) errors.push(`principals[${i}].kind: must be one of ${[...principalKinds].join(', ')}.`);
      if (p.mfa_registered !== undefined && p.mfa_registered !== null && typeof p.mfa_registered !== 'boolean') {
        errors.push(`principals[${i}].mfa_registered: must be boolean or null.`);
      }
      if (p.risk_factors !== undefined && !Array.isArray(p.risk_factors)) errors.push(`principals[${i}].risk_factors: must be an array.`);
    });
  }

  if (o.role_assignments !== undefined) {
    (o.role_assignments as Array<Record<string, unknown>>).forEach((r, i) => {
      if (typeof r.principal_ref !== 'string') errors.push(`role_assignments[${i}].principal_ref: required string.`);
      if (typeof r.role_name !== 'string') errors.push(`role_assignments[${i}].role_name: required string.`);
      if (typeof r.scope !== 'string') errors.push(`role_assignments[${i}].scope: required string.`);
    });
  }
  if (o.trust_edges !== undefined) {
    (o.trust_edges as Array<Record<string, unknown>>).forEach((e, i) => {
      if (typeof e.src_ref !== 'string') errors.push(`trust_edges[${i}].src_ref: required string.`);
      if (typeof e.dst_ref !== 'string') errors.push(`trust_edges[${i}].dst_ref: required string.`);
      if (!edgeKinds.has(e.edge_kind as string)) errors.push(`trust_edges[${i}].edge_kind: must be one of ${[...edgeKinds].join(', ')}.`);
    });
  }
  if (o.ca_policies !== undefined) {
    (o.ca_policies as Array<Record<string, unknown>>).forEach((p, i) => {
      if (typeof p.policy_id !== 'string') errors.push(`ca_policies[${i}].policy_id: required string.`);
      if (typeof p.display_name !== 'string') errors.push(`ca_policies[${i}].display_name: required string.`);
      if (!caStates.has(p.state as string)) errors.push(`ca_policies[${i}].state: must be one of ${[...caStates].join(', ')}.`);
    });
  }
  if (o.consent_grants !== undefined) {
    (o.consent_grants as Array<Record<string, unknown>>).forEach((c, i) => {
      if (typeof c.app_id !== 'string') errors.push(`consent_grants[${i}].app_id: required string.`);
      if (typeof c.consented_by !== 'string') errors.push(`consent_grants[${i}].consented_by: required string.`);
      if (c.scopes !== undefined && !Array.isArray(c.scopes)) errors.push(`consent_grants[${i}].scopes: must be an array.`);
    });
  }
  if (o.audit_events !== undefined) {
    (o.audit_events as Array<Record<string, unknown>>).forEach((e, i) => {
      if (typeof e.occurred_at !== 'string' || Number.isNaN(Date.parse(e.occurred_at))) errors.push(`audit_events[${i}].occurred_at: required ISO date string.`);
      if (typeof e.actor !== 'string') errors.push(`audit_events[${i}].actor: required string.`);
      if (typeof e.activity !== 'string') errors.push(`audit_events[${i}].activity: required string.`);
      if (typeof e.category !== 'string') errors.push(`audit_events[${i}].category: required string.`);
    });
  }
  if (o.findings !== undefined) {
    (o.findings as Array<Record<string, unknown>>).forEach((f, i) => {
      if (typeof f.title !== 'string') errors.push(`findings[${i}].title: required string.`);
      if (!severities.has(f.severity as string)) errors.push(`findings[${i}].severity: must be one of ${[...severities].join(', ')}.`);
      if (typeof f.description !== 'string') errors.push(`findings[${i}].description: required string.`);
      if (typeof f.category !== 'string') errors.push(`findings[${i}].category: required string.`);
    });
  }
  if (o.attack_paths !== undefined) {
    (o.attack_paths as Array<Record<string, unknown>>).forEach((p, i) => {
      if (typeof p.source_ref !== 'string') errors.push(`attack_paths[${i}].source_ref: required string.`);
      if (typeof p.target_ref !== 'string') errors.push(`attack_paths[${i}].target_ref: required string.`);
      if (!Array.isArray(p.hops) || p.hops.length === 0) errors.push(`attack_paths[${i}].hops: required non-empty array.`);
      else if (!(p.hops as Array<Record<string, unknown>>).every((h) => typeof h.ref === 'string' && typeof h.edge === 'string' && typeof h.note === 'string')) {
        errors.push(`attack_paths[${i}].hops: each hop needs ref, edge, note strings.`);
      }
    });
  }
  if (o.detections !== undefined) {
    (o.detections as Array<Record<string, unknown>>).forEach((d, i) => {
      if (typeof d.kind !== 'string') errors.push(`detections[${i}].kind: required string.`);
      if (!severities.has(d.severity as string)) errors.push(`detections[${i}].severity: must be one of ${[...severities].join(', ')}.`);
      if (typeof d.summary !== 'string') errors.push(`detections[${i}].summary: required string.`);
      if (typeof d.detected_at !== 'string' || Number.isNaN(Date.parse(d.detected_at))) errors.push(`detections[${i}].detected_at: required ISO date string.`);
      if (d.triage_status !== undefined && !triage.has(d.triage_status as string)) errors.push(`detections[${i}].triage_status: must be one of ${[...triage].join(', ')}.`);
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: o as unknown as SnapshotPayload };
}
