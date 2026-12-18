import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type {
  AttackPath,
  AuditEvent,
  CaPolicy,
  ConsentGrant,
  Detection,
  EnvironmentData,
  Finding,
  Principal,
  RoleAssignment,
  Scan,
  TrustEdge,
} from './types';

export type EnvState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: EnvironmentData };

export async function listScans(): Promise<Scan[]> {
  const { data, error } = await supabase
    .from('scans')
    .select('*')
    .order('captured_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Scan[];
}

export function useEnvironment(scanId: string | null): EnvState {
  const [state, setState] = useState<EnvState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState({ status: 'loading' });
      try {
        const data = await loadEnvironment(scanId);
        if (!cancelled) setState({ status: 'ready', data });
      } catch (err) {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : String(err) });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [scanId]);

  return state;
}

export async function loadEnvironment(scanId: string | null): Promise<EnvironmentData> {
  let targetId = scanId;
  let scan: Scan | undefined;

  if (targetId) {
    const { data, error } = await supabase.from('scans').select('*').eq('id', targetId).maybeSingle();
    if (error) throw new Error(error.message);
    scan = (data as Scan | null) ?? undefined;
  } else {
    const { data, error } = await supabase
      .from('scans')
      .select('*')
      .order('captured_at', { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    scan = (data as Scan[] | null)?.[0];
  }
  if (!scan) throw new Error('No environment snapshot found. Import a scan first.');
  targetId = scan.id;

  const [principals, roleAssignments, trustEdges, caPolicies, consentGrants, auditEvents, findings, attackPaths, detections] =
    await Promise.all([
      supabase.from('principals').select('*').eq('scan_id', targetId),
      supabase.from('role_assignments').select('*').eq('scan_id', targetId),
      supabase.from('trust_edges').select('*').eq('scan_id', targetId),
      supabase.from('ca_policies').select('*').eq('scan_id', targetId),
      supabase.from('consent_grants').select('*').eq('scan_id', targetId),
      supabase.from('audit_events').select('*').eq('scan_id', targetId).order('occurred_at', { ascending: false }),
      supabase.from('findings').select('*').eq('scan_id', targetId),
      supabase.from('attack_paths').select('*').eq('scan_id', targetId),
      supabase.from('detections').select('*').eq('scan_id', targetId).order('detected_at', { ascending: false }),
    ]);

  const results = [principals, roleAssignments, trustEdges, caPolicies, consentGrants, auditEvents, findings, attackPaths, detections];
  const firstErr = results.find((r) => r.error);
  if (firstErr) throw new Error(firstErr.error!.message);

  return {
    scan,
    principals: (principals.data ?? []) as Principal[],
    roleAssignments: (roleAssignments.data ?? []) as RoleAssignment[],
    trustEdges: (trustEdges.data ?? []) as TrustEdge[],
    caPolicies: (caPolicies.data ?? []) as CaPolicy[],
    consentGrants: (consentGrants.data ?? []) as ConsentGrant[],
    auditEvents: (auditEvents.data ?? []) as AuditEvent[],
    findings: (findings.data ?? []) as Finding[],
    attackPaths: (attackPaths.data ?? []) as AttackPath[],
    detections: (detections.data ?? []) as Detection[],
  };
}
