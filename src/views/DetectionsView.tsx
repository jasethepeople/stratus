import { useState } from 'react';
import { Siren, TrendingUp } from 'lucide-react';
import type { Detection, EnvironmentData, Severity } from '@/lib/types';
import { severityOrder } from '@/lib/types';
import { severityStyles } from '@/lib/analysis';
import { Panel, SeverityBadge, Stat } from '@/components/ui';

const kindLabel: Record<string, string> = {
  legacy_protocol_signin: 'Legacy protocol sign-in',
  illicit_consent: 'Illicit consent grant',
  credential_add: 'Credential added',
  device_code_flow_blocked: 'Device-code flow (blocked)',
  admin_consent_grant: 'Admin consent granted',
  role_elevation: 'Role elevation',
};

const triageFlow: Record<Detection['triage_status'], Detection['triage_status']> = {
  new: 'investigating',
  investigating: 'contained',
  contained: 'false_positive',
  false_positive: 'new',
};

const triageStyle: Record<Detection['triage_status'], string> = {
  new: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  investigating: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  contained: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  false_positive: 'bg-slate-500/15 text-slate-400 border-slate-500/40',
};

export function DetectionsView({ data }: { data: EnvironmentData }) {
  const [statusOverride, setStatusOverride] = useState<Record<string, Detection['triage_status']>>({});
  const [filter, setFilter] = useState<'all' | 'open'>('open');

  const detections = [...data.detections].sort(
    (a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
  );
  const visible = filter === 'all' ? detections : detections.filter((d) => (statusOverride[d.id] ?? d.triage_status) !== 'false_positive' && (statusOverride[d.id] ?? d.triage_status) !== 'contained');

  const counts = {
    critical: detections.filter((d) => d.severity === 'critical').length,
    investigating: detections.filter((d) => (statusOverride[d.id] ?? d.triage_status) === 'investigating').length,
    contained: detections.filter((d) => (statusOverride[d.id] ?? d.triage_status) === 'contained').length,
    new: detections.filter((d) => (statusOverride[d.id] ?? d.triage_status) === 'new').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Detection Timeline</h1>
          <p className="mt-1 text-sm text-slate-500">
            Suspicious activity classified from this snapshot's audit events, triaged in-app.
          </p>
        </div>
        <div className="flex rounded border border-surface-700/60 text-xs">
          {(['open', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 capitalize transition-colors ${
                filter === f ? 'bg-sky-500/15 text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="New" value={counts.new} tone={counts.new ? 'high' : 'ok'} />
        <Stat label="Investigating" value={counts.investigating} />
        <Stat label="Contained" value={counts.contained} tone="ok" />
        <Stat label="Critical" value={counts.critical} tone={counts.critical ? 'critical' : 'ok'} />
      </div>

      <Panel title={`Events (${visible.length} shown)`} icon={<Siren size={16} className="text-slate-500" />}>
        <div className="relative space-y-3 before:absolute before:left-[7px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-surface-700">
          {visible.map((d) => {
            const status = statusOverride[d.id] ?? d.triage_status;
            return (
              <article
                key={d.id}
                className={`relative ml-6 rounded-lg border border-surface-700/60 ${severityStyles[d.severity as Severity].bg} p-4`}
              >
                <span className={`absolute -left-[29px] top-5 h-3.5 w-3.5 rounded-full border-2 border-surface-950 ${severityStyles[d.severity as Severity].dot}`} />
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={d.severity} />
                  <h3 className="text-sm font-semibold text-slate-100">{kindLabel[d.kind] ?? d.kind}</h3>
                  <span className="mono text-xs text-slate-500">{d.principal}</span>
                  <span className="ml-auto text-xs text-slate-500">{new Date(d.detected_at).toLocaleString()}</span>
                </div>
                <p className="mt-2 text-sm text-slate-400">{d.summary}</p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => setStatusOverride((prev) => ({ ...prev, [d.id]: triageFlow[status] }))}
                    className={`rounded border px-2 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors hover:brightness-125 ${triageStyle[status]}`}
                  >
                    {status}
                  </button>
                  <span className="text-[11px] text-slate-600">click to advance triage</span>
                </div>
              </article>
            );
          })}
          {visible.length === 0 && (
            <div className="flex items-center gap-2 p-4 text-sm text-slate-500">
              <TrendingUp size={16} /> Nothing requiring triage.
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
