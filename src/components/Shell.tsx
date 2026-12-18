import type { ReactNode } from 'react';
import { Activity, FileText, FileUp, GitBranch, LayoutDashboard, ShieldCheck, Siren } from 'lucide-react';

export type ViewId = 'posture' | 'paths' | 'ca' | 'detections' | 'report';

const navItems: Array<{ id: ViewId; label: string; icon: ReactNode }> = [
  { id: 'posture', label: 'Posture', icon: <LayoutDashboard size={16} /> },
  { id: 'paths', label: 'Attack Paths', icon: <GitBranch size={16} /> },
  { id: 'ca', label: 'CA Audit', icon: <ShieldCheck size={16} /> },
  { id: 'detections', label: 'Detections', icon: <Siren size={16} /> },
  { id: 'report', label: 'Report', icon: <FileText size={16} /> },
];

export function Shell({ view, onNavigate, tenantLabel, capturedAt, snapshots, activeScanId, onSelectScan, onOpenImport, children }: {
  view: ViewId;
  onNavigate: (v: ViewId) => void;
  tenantLabel: string;
  capturedAt: string;
  snapshots: Array<{ id: string; tenant_label: string; captured_at: string }>;
  activeScanId: string | null;
  onSelectScan: (id: string) => void;
  onOpenImport: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-surface-950 text-slate-300">
      <aside className="flex w-56 shrink-0 flex-col border-r border-surface-700/60 bg-surface-900">
        <div className="flex items-center gap-2.5 border-b border-surface-700/60 px-4 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-sky-500/15 text-sky-300">
            <Activity size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-100">Stratus</div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">Identity Defense</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-2.5 rounded px-3 py-2 text-sm transition-colors ${
                view === item.id
                  ? 'bg-sky-500/10 text-sky-300'
                  : 'text-slate-400 hover:bg-surface-800 hover:text-slate-200'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-surface-700/60 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Snapshot</div>
          <select
            value={activeScanId ?? ''}
            onChange={(e) => onSelectScan(e.target.value)}
            className="mt-1.5 w-full rounded border border-surface-700 bg-surface-800 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500"
          >
            {snapshots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.tenant_label} — {new Date(s.captured_at).toLocaleDateString()}
              </option>
            ))}
          </select>
          <div className="mt-1.5 text-[11px] text-slate-500">
            captured {new Date(capturedAt).toLocaleString()}
          </div>
          <button
            onClick={onOpenImport}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded border border-surface-700 px-2 py-1.5 text-xs text-slate-300 transition-colors hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-300"
          >
            <FileUp size={13} /> Import snapshot
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl p-6">{children}</div>
      </main>
    </div>
  );
}
