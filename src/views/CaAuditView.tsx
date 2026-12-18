import { ShieldAlert, ShieldCheck } from 'lucide-react';
import type { EnvironmentData } from '@/lib/types';
import { caGaps } from '@/lib/analysis';
import { Panel, SeverityBadge } from '@/components/ui';

const stateStyle: Record<string, string> = {
  enabled: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  enabledForReporting: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  disabled: 'bg-slate-500/15 text-slate-400 border-slate-500/40',
};

export function CaAuditView({ data }: { data: EnvironmentData }) {
  const gaps = caGaps(data.caPolicies);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Conditional Access Audit</h1>
        <p className="mt-1 text-sm text-slate-500">
          Each policy evaluated against the known bypass matrix: legacy clients, user exclusions, app scoping, and report-only mode.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {data.caPolicies.map((policy) => {
          const policyGaps = gaps.filter((g) => g.policy.id === policy.id);
          return (
            <Panel
              key={policy.id}
              title={policy.display_name}
              icon={
                policyGaps.length === 0
                  ? <ShieldCheck size={16} className="text-emerald-400" />
                  : <ShieldAlert size={16} className="text-amber-400" />
              }
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${stateStyle[policy.state]}`}>
                    {policy.state}
                  </span>
                  <span className="mono rounded bg-surface-800 px-1.5 py-0.5 text-[11px] text-slate-400">{policy.policy_id}</span>
                  <span className="text-[11px] text-slate-500">
                    controls: {policy.grant_controls.join(', ') || 'none'}
                  </span>
                </div>

                <div className="mono rounded border border-surface-700/60 bg-surface-900/60 p-3 text-xs text-slate-400">
                  <div>client_apps: {policy.conditions.client_apps?.join(', ') ?? 'all'}</div>
                  {policy.conditions.cloud_apps && <div>cloud_apps: {policy.conditions.cloud_apps.join(', ')}</div>}
                  {policy.scope_users?.[0]?.exclusions && (
                    <div>exclusions: {policy.scope_users[0].exclusions.join(', ')}</div>
                  )}
                  {policy.conditions.legacy_clients_excluded && <div className="text-red-300">legacy_clients: excluded</div>}
                  {policy.conditions.legacy_clients_targeted && <div>legacy_clients: targeted</div>}
                </div>

                {policyGaps.length > 0 ? (
                  <div className="space-y-2">
                    {policyGaps.map((g, i) => (
                      <div key={i} className="rounded border border-surface-700/60 bg-surface-900/60 p-3">
                        <div className="flex items-center gap-2">
                          <SeverityBadge severity={g.severity} />
                          <span className="text-sm font-medium text-slate-200">{g.gap}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{g.detail}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
                    No bypass gaps identified for this policy.
                  </div>
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      {gaps.some((g) => g.policy === undefined) && (
        <Panel title="Environment-wide gaps">
          {gaps.filter((g) => g.policy === undefined).map((g, i) => (
            <div key={i} className="flex items-center gap-3 rounded border border-surface-700/60 p-3">
              <SeverityBadge severity={g.severity} />
              <span className="text-sm text-slate-200">{g.gap}</span>
              <span className="text-xs text-slate-500">{g.detail}</span>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
