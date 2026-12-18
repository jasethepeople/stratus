import { supabase } from './supabase';
import type { SnapshotPayload } from './snapshotSchema';

export type ImportResult = { ok: true; scanId: string } | { ok: false; message: string };

export async function importSnapshot(payload: SnapshotPayload): Promise<ImportResult> {
  try {
    const { data: scan, error: scanErr } = await supabase
      .from('scans')
      .insert({
        tenant_label: payload.tenant_label.trim(),
        cloud: payload.cloud,
        captured_at: payload.captured_at ?? new Date().toISOString(),
        captured_by: 'import',
        notes: payload.notes ?? 'Imported via console upload',
      })
      .select('id')
      .maybeSingle();

    if (scanErr) throw new Error(`Creating snapshot failed: ${scanErr.message}`);
    if (!scan) throw new Error('Creating snapshot failed: no row returned.');
    const scanId = scan.id as string;

    const principaData = payload.principals.map((p) => ({
      scan_id: scanId,
      ref: p.ref,
      display_name: p.display_name,
      kind: p.kind,
      tenant: payload.tenant_label.trim(),
      is_privileged: p.is_privileged ?? false,
      legacy_auth_enabled: p.legacy_auth_enabled ?? false,
      mfa_registered: p.mfa_registered ?? null,
      risk_factors: p.risk_factors ?? [],
      attrs: p.attrs ?? {},
    }));

    // Role assignments and trust edges may reference principals we just inserted;
    // run after so foreign key checks pass.
    const { error: pErr } = await supabase.from('principals').insert(principaData);
    if (pErr) throw new Error(`Inserting principals failed: ${pErr.message}`);

    if (payload.role_assignments?.length) {
      const { error } = await supabase.from('role_assignments').insert(
        payload.role_assignments.map((r) => ({
          scan_id: scanId,
          principal_ref: r.principal_ref,
          role_name: r.role_name,
          scope: r.scope,
          created_at_env: r.created_at_env ?? null,
          attrs: r.attrs ?? {},
        }))
      );
      if (error) throw new Error(`Inserting role assignments failed: ${error.message}`);
    }

    if (payload.trust_edges?.length) {
      const { error } = await supabase.from('trust_edges').insert(
        payload.trust_edges.map((e) => ({
          scan_id: scanId,
          src_ref: e.src_ref,
          dst_ref: e.dst_ref,
          edge_kind: e.edge_kind,
          requires_mfa: e.requires_mfa ?? false,
          requires_external_id: e.requires_external_id ?? false,
          attrs: e.attrs ?? {},
        }))
      );
      if (error) throw new Error(`Inserting trust edges failed: ${error.message}`);
    }

    if (payload.ca_policies?.length) {
      const { error } = await supabase.from('ca_policies').insert(
        payload.ca_policies.map((p) => ({
          scan_id: scanId,
          policy_id: p.policy_id,
          display_name: p.display_name,
          state: p.state,
          conditions: p.conditions ?? {},
          grant_controls: p.grant_controls ?? [],
          scope_users: p.scope_users ?? [{ type: 'all' }],
          scope_apps: p.scope_apps ?? [{ type: 'all' }],
          raw_json: p.raw_json ?? {},
        }))
      );
      if (error) throw new Error(`Inserting CA policies failed: ${error.message}`);
    }

    if (payload.consent_grants?.length) {
      const { error } = await supabase.from('consent_grants').insert(
        payload.consent_grants.map((c) => ({
          scan_id: scanId,
          app_id: c.app_id,
          app_display_name: c.app_display_name,
          scopes: c.scopes ?? [],
          consented_by: c.consented_by,
          is_admin_consent: c.is_admin_consent ?? false,
          is_multi_tenant: c.is_multi_tenant ?? false,
          granted_at: c.granted_at ?? null,
          attrs: c.attrs ?? {},
        }))
      );
      if (error) throw new Error(`Inserting consent grants failed: ${error.message}`);
    }

    if (payload.audit_events?.length) {
      const { error } = await supabase.from('audit_events').insert(
        payload.audit_events.map((e) => ({
          scan_id: scanId,
          occurred_at: e.occurred_at,
          actor: e.actor,
          activity: e.activity,
          category: e.category,
          target: e.target ?? '',
          result: e.result ?? 'success',
          raw_json: e.raw_json ?? {},
        }))
      );
      if (error) throw new Error(`Inserting audit events failed: ${error.message}`);
    }

    if (payload.findings?.length) {
      const { error } = await supabase.from('findings').insert(
        payload.findings.map((f) => ({
          scan_id: scanId,
          title: f.title,
          severity: f.severity,
          category: f.category,
          target_ref: f.target_ref ?? '',
          description: f.description,
          evidence: f.evidence ?? [],
          remediation: f.remediation ?? '',
          status: 'open' as const,
        }))
      );
      if (error) throw new Error(`Inserting findings failed: ${error.message}`);
    }

    if (payload.attack_paths?.length) {
      const { error } = await supabase.from('attack_paths').insert(
        payload.attack_paths.map((p) => ({
          scan_id: scanId,
          source_ref: p.source_ref,
          target_ref: p.target_ref,
          hops: p.hops,
          length: p.hops.length,
          reversible: p.reversible ?? true,
          blocked_by: p.blocked_by ?? [],
        }))
      );
      if (error) throw new Error(`Inserting attack paths failed: ${error.message}`);
    }

    if (payload.detections?.length) {
      const { error } = await supabase.from('detections').insert(
        payload.detections.map((d) => ({
          scan_id: scanId,
          kind: d.kind,
          severity: d.severity,
          principal: d.principal ?? '',
          summary: d.summary,
          detected_at: d.detected_at,
          triage_status: d.triage_status ?? 'new',
          attrs: d.attrs ?? {},
        }))
      );
      if (error) throw new Error(`Inserting detections failed: ${error.message}`);
    }

    return { ok: true, scanId };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
