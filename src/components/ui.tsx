import type { ReactNode } from 'react';
import type { Severity } from '@/lib/types';
import { severityStyles } from '@/lib/analysis';

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = severityStyles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${s.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {severity}
    </span>
  );
}

export function Panel({ title, icon, actions, children, className = '' }: {
  title?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-surface-700/60 bg-surface-850/80 ${className}`}>
      {title && (
        <header className="flex items-center justify-between border-b border-surface-700/60 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            {icon}
            {title}
          </h2>
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, tone = 'default', sub }: {
  label: string;
  value: string | number;
  tone?: 'default' | 'critical' | 'high' | 'ok';
  sub?: string;
}) {
  const toneCls =
    tone === 'critical' ? 'text-red-300' :
    tone === 'high' ? 'text-orange-300' :
    tone === 'ok' ? 'text-emerald-300' :
    'text-slate-100';
  return (
    <div className="rounded-lg border border-surface-700/60 bg-surface-850/80 px-4 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${toneCls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
