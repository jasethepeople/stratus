import { AlertTriangle, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import type { EnvironmentData } from '@/lib/types';
import { countBySeverity, postureScore, severityStyles, sortSeverity } from '@/lib/analysis';
import { Panel, SeverityBadge, Stat } from '@/components/ui';

export function PostureView({ data, compare }: { data: EnvironmentData; compare?: EnvironmentData }) {
  const score = postureScore(data.findings);
  const bySev = countBySeverity(data.findings);
  const openFindings = sortSeverity(data.findings.filter((f) => f.status !== 'resolved'));

  const users = data.principals.filter((p) => p.kind === 'user');
  const noMfa = users.filter((u) => u.mfa_registered === false);
  const legacyUsers = data.principals.filter((p) => p.legacy_auth_enabled);
  const reportOnly = data.caPolicies.filter((p) => p.state === 'enabledForReporting').length;

  const gradeColor =
    score.score >= 75 ? 'text-emerald-300' : score.score >= 50 ? 'text-amber-300' : 'text-red-300';

  const prevScore = compare ? postureScore(compare.findings) : null;
  const delta = prevScore ? score.score - prevScore.score : null;

  const newFindings = compare
    ? openFindings.filter((f) => !compare.findings.some((cf) => cf.title === f.title))
    : [];
  const resolvedFindings = compare
    ? sortSeverity(compare.findings.filter((cf) => cf.status !== 'resolved' && !data.findings.some((f) => f.title === cf.title)))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Posture Overview</h1>
        <p className="mt-1 text-sm text-slate-500">
          {data.principals.length} principals · {data.caPolicies.length} CA policies · {data.consentGrants.length} consent grants analyzed
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-lg border border-surface-700/60 bg-surface-850/80 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Posture Score</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-3xl font-semibold ${gradeColor}`}>{score.score}</span>
            <span className={`text-lg font-medium ${gradeColor}`}>{score.grade}</span>
            {delta !== null && (
              <span
                className={`text-sm font-medium ${delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-red-400' : 'text-slate-500'}`}
              >
                {delta > 0 ? `+${delta}` : delta} vs {compare?.scan.tenant_label}
              </span>
            )}
          </div>
        </div>
        <Stat label="Critical" value={bySev.critical} tone={bySev.critical ? 'critical' : 'ok'} />
        <Stat label="High" value={bySev.high} tone={bySev.high ? 'high' : 'ok'} />
        <Stat label="No-MFA users" value={noMfa.length} tone={noMfa.length ? 'high' : 'ok'} sub={`${users.length} total users`} />
        <Stat label="Legacy-auth enabled" value={legacyUsers.length} tone={legacyUsers.length ? 'high' : 'ok'} sub={`${reportOnly} CA policy in report-only`} />
      </div>

      {compare && (newFindings.length > 0 || resolvedFindings.length > 0) && (
        <Panel title={`Diff vs ${compare.scan.tenant_label}`} icon={<ShieldAlert size={16} className="text-slate-500" />}>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-red-400">New in {data.scan.tenant_label}</div>
              {newFindings.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Nothing new.</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {newFindings.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 text-xs text-slate-300">
                      <SeverityBadge severity={f.severity} /> {f.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Resolved since {compare.scan.tenant_label}</div>
              {resolvedFindings.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Nothing resolved.</p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {resolvedFindings.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 text-xs text-slate-400 line-through">
                      <SeverityBadge severity={f.severity} /> {f.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Panel>
      )}

      <Panel
        title={`Findings (${openFindings.length} open)`}
        icon={<ShieldAlert size={16} className="text-slate-500" />}
      >
        <div className="space-y-3">
          {openFindings.map((f) => (
            <article key={f.id} className={`rounded-lg border border-surface-700/60 ${severityStyles[f.severity].bg} p-4`}>
              <div className="flex flex-wrap items-center gap-3">
                <SeverityBadge severity={f.severity} />
                <h3 className="text-sm font-semibold text-slate-100">{f.title}</h3>
                <span className="mono rounded bg-surface-800 px-1.5 py-0.5 text-[11px] text-slate-400">{f.target_ref}</span>
                <span className="ml-auto rounded border border-surface-700 px-2 py-0.5 text-[11px] uppercase tracking-wider text-slate-400">
                  {f.category}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.description}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded border border-surface-700/60 bg-surface-900/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <KeyRound size={12} /> Evidence
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {f.evidence.map((e, i) => (
                      <li key={i} className="mono text-xs text-slate-400">{e}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded border border-surface-700/60 bg-surface-900/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Lock size={12} /> Remediation
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{f.remediation}</p>
                </div>
              </div>
            </article>
          ))}
          {openFindings.length === 0 && (
            <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              <AlertTriangle size={16} /> No open findings — posture is clean.
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
