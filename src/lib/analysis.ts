import type { CaPolicy, EnvironmentData, Severity } from './types';
import { severityOrder } from './types';

export const severityStyles: Record<Severity, { badge: string; text: string; bg: string; dot: string }> = {
  critical: { badge: 'bg-red-500/15 text-red-300 border-red-500/40', text: 'text-red-300', bg: 'bg-red-500/10', dot: 'bg-red-400' },
  high: { badge: 'bg-orange-500/15 text-orange-300 border-orange-500/40', text: 'text-orange-300', bg: 'bg-orange-500/10', dot: 'bg-orange-400' },
  medium: { badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40', text: 'text-amber-300', bg: 'bg-amber-500/10', dot: 'bg-amber-400' },
  low: { badge: 'bg-sky-500/15 text-sky-300 border-sky-500/40', text: 'text-sky-300', bg: 'bg-sky-500/10', dot: 'bg-sky-400' },
  info: { badge: 'bg-slate-500/15 text-slate-300 border-slate-500/40', text: 'text-slate-300', bg: 'bg-slate-500/10', dot: 'bg-slate-400' },
};

export function countBySeverity<T extends { severity: Severity }>(items: T[]): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const item of items) out[item.severity] += 1;
  return out;
}

export function sortSeverity<T extends { severity: Severity }>(items: T[]): T[] {
  return [...items].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

export type PostureScore = {
  score: number; // 0-100, higher is better
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  criticalCount: number;
  highCount: number;
};

export function postureScore(findings: EnvironmentData['findings']): PostureScore {
  const open = findings.filter((f) => f.status !== 'resolved');
  const c = open.filter((f) => f.severity === 'critical').length;
  const h = open.filter((f) => f.severity === 'high').length;
  const m = open.filter((f) => f.severity === 'medium').length;
  const penalty = c * 22 + h * 10 + m * 4;
  const score = Math.max(0, 100 - penalty);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  return { score, grade, criticalCount: c, highCount: h };
}

export type CaGap = {
  policy: CaPolicy;
  gap: string;
  detail: string;
  severity: Severity;
};

// Evaluates the bypass matrix against each policy's captured shape.
export function caGaps(policies: CaPolicy[]): CaGap[] {
  const gaps: CaGap[] = [];
  const anyEnforcedMfa = policies.some((p) => p.state === 'enabled' && p.grant_controls.includes('mfa'));

  for (const policy of policies) {
    if (policy.state === 'enabledForReporting') {
      gaps.push({
        policy,
        gap: 'Report-only enforcement',
        detail: 'Controls are logged, not enforced. Any client bypasses this policy today.',
        severity: 'critical',
      });
    }
    if (policy.state === 'disabled') {
      gaps.push({
        policy,
        gap: 'Policy disabled',
        detail: 'This policy provides no protection while disabled.',
        severity: 'high',
      });
    }
    if (policy.state === 'enabled' && policy.conditions.legacy_clients_excluded) {
      gaps.push({
        policy,
        gap: 'Legacy clients excluded',
        detail: 'Legacy authentication (IMAP/POP/SMTP and other legacy clients) bypasses this policy entirely.',
        severity: 'critical',
      });
    }
    if (policy.state === 'enabled' && (policy.scope_users?.[0]?.exclusions?.length ?? 0) > 0) {
      const excl = policy.scope_users[0].exclusions ?? [];
      gaps.push({
        policy,
        gap: `User exclusions (${excl.length})`,
        detail: `Excluded from enforcement: ${excl.join(', ')}. Excluded admins are a direct bypass path.`,
        severity: 'high',
      });
    }
    if (policy.state === 'enabled' && policy.conditions.cloud_apps && policy.conditions.cloud_apps.length > 0) {
      gaps.push({
        policy,
        gap: 'App-scoped coverage',
        detail: `Only applies to: ${policy.conditions.cloud_apps.join(', ')}. Other cloud apps and programmatic access (Graph, ARM) are not covered.`,
        severity: 'high',
      });
    }
  }

  if (!anyEnforcedMfa) {
    gaps.push({
      policy: policies[0],
      gap: 'No enforced MFA anywhere',
      detail: 'No enabled policy requires MFA. Every account authenticates with password only.',
      severity: 'critical',
    });
  }

  return gaps;
}

export function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
