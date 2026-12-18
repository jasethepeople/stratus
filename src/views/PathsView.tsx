import { useMemo, useState } from 'react';
import { GitBranch, Info } from 'lucide-react';
import type { AttackPath, EnvironmentData } from '@/lib/types';
import { Panel } from '@/components/ui';

const nodeFill: Record<string, string> = {
  start: '#1e3a5f',
  consent: '#7c2d12',
  app_role: '#3f3f1f',
  owner: '#3a1a3a',
  role_assignment: '#1a3a2a',
  credential_reset: '#3a1a1a',
  finish: '#14532d',
};

type LaidNode = { ref: string; edge: string; note: string; pathIdx: number; hopIdx: number; x: number; y: number };
type LaidEdge = { from: LaidNode; to: LaidNode };

function layout(paths: AttackPath[]) {
  const colWidth = 230;
  const rowHeight = 90;
  const marginX = 60;
  const marginY = 50;
  const nodes = new Map<string, LaidNode>();
  const edges: LaidEdge[] = [];

  paths.forEach((path, pathIdx) => {
    path.hops.forEach((hop, hopIdx) => {
      const key = `${pathIdx}:${hopIdx}`;
      if (!nodes.has(key)) {
        nodes.set(key, {
          ...hop,
          pathIdx,
          hopIdx,
          x: marginX + hopIdx * colWidth,
          y: marginY + pathIdx * rowHeight,
        });
      }
      if (hopIdx > 0) {
        edges.push({ from: nodes.get(`${pathIdx}:${hopIdx - 1}`)!, to: nodes.get(key)! });
      }
    });
  });

  const width = marginX * 2 + (Math.max(...paths.map((p) => p.hops.length)) - 1) * colWidth;
  const height = marginY * 2 + (paths.length - 1) * rowHeight;
  return { nodes: [...nodes.values()], edges, width, height };
}

export function PathsView({ data }: { data: EnvironmentData }) {
  const [selected, setSelected] = useState<number>(0);
  const paths = data.attackPaths;
  const current = paths[selected];

  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    data.principals.forEach((p) => m.set(p.ref, p.display_name));
    return (ref: string) => m.get(ref) ?? ref;
  }, [data.principals]);

  const { nodes, edges, width, height } = useMemo(() => layout(paths), [paths]);

  if (paths.length === 0) {
    return (
      <Panel title="Attack Paths" icon={<GitBranch size={16} className="text-slate-500" />}>
        <p className="text-sm text-slate-500">No attack paths found in this snapshot.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Attack Paths</h1>
        <p className="mt-1 text-sm text-slate-500">
          How a low-privilege principal could reach Global Administrator in this environment.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel title="Path Graph" icon={<GitBranch size={16} className="text-slate-500" />}>
          <div className="overflow-x-auto">
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto">
              <defs>
                <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 z" fill="#475569" />
                </marker>
              </defs>
              {edges.map((e, i) => {
                const active = e.from.pathIdx === selected;
                const x1 = e.from.x + 80, y1 = e.from.y, x2 = e.to.x - 80, y2 = e.to.y;
                return (
                  <line
                    key={i}
                    x1={x1} y1={y1} x2={x2} y2={y2}
                    stroke={active ? '#38bdf8' : '#334155'}
                    strokeWidth={active ? 2 : 1.5}
                    markerEnd="url(#arrow)"
                  />
                );
              })}
              {nodes.map((n, i) => {
                const active = n.pathIdx === selected;
                return (
                  <g key={i} onClick={() => setSelected(n.pathIdx)} className="cursor-pointer">
                    <rect
                      x={n.x - 80} y={n.y - 24} width={160} height={48} rx={8}
                      fill={nodeFill[n.edge] ?? '#1e293b'}
                      stroke={active ? '#38bdf8' : '#475569'}
                      strokeWidth={active ? 2 : 1}
                    />
                    <text x={n.x} y={n.y - 4} textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="600">
                      {nameOf(n.ref)}
                    </text>
                    <text x={n.x} y={n.y + 12} textAnchor="middle" fill="#94a3b8" fontSize="10">
                      {n.edge}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel title="Paths">
            <div className="space-y-2">
              {paths.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => setSelected(i)}
                  className={`w-full rounded border px-3 py-2.5 text-left text-sm transition-colors ${
                    i === selected
                      ? 'border-sky-500/50 bg-sky-500/10 text-sky-200'
                      : 'border-surface-700/60 text-slate-400 hover:bg-surface-800'
                  }`}
                >
                  <div className="font-medium">{nameOf(p.source_ref)} → {p.target_ref}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{p.length} hops · {p.reversible ? 'reversible' : 'one-way'}</div>
                </button>
              ))}
            </div>
          </Panel>

          {current && (
            <Panel title="Hop Detail" icon={<Info size={16} className="text-slate-500" />}>
              <ol className="space-y-3">
                {current.hops.map((h, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mono mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-800 text-[11px] text-sky-300">
                      {i + 1}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-slate-200">{nameOf(h.ref)}</div>
                      <div className="text-xs leading-relaxed text-slate-500">{h.note}</div>
                    </div>
                  </li>
                ))}
              </ol>
              {current.blocked_by.length > 0 && (
                <div className="mt-4 rounded border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">Currently blocked by</div>
                  <ul className="mt-1 space-y-0.5">
                    {current.blocked_by.map((b, i) => (
                      <li key={i} className="mono text-xs text-amber-200/80">{b}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
