import { Download, FileText } from 'lucide-react';
import type { EnvironmentData } from '@/lib/types';
import { caGaps, countBySeverity, postureScore, sortSeverity } from '@/lib/analysis';
import { Panel } from '@/components/ui';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildReportHtml(data: EnvironmentData): string {
  const score = postureScore(data.findings);
  const bySev = countBySeverity(data.findings);
  const findings = sortSeverity(data.findings.filter((f) => f.status !== 'resolved'));
  const gaps = caGaps(data.caPolicies);

  const sevColor: Record<string, string> = {
    critical: '#f87171', high: '#fb923c', medium: '#fbbf24', low: '#38bdf8', info: '#94a3b8',
  };

  const findingsHtml = findings.map((f) => `
    <div class="finding">
      <div class="fhead">
        <span class="sev" style="color:${sevColor[f.severity]}">${esc(f.severity)}</span>
        <strong>${esc(f.title)}</strong>
        <code>${esc(f.target_ref)}</code>
      </div>
      <p>${esc(f.description)}</p>
      <div class="cols"><div><h4>Evidence</h4><ul>${f.evidence.map((e) => `<li><code>${esc(e)}</code></li>`).join('')}</ul></div>
      <div><h4>Remediation</h4><p>${esc(f.remediation)}</p></div></div>
    </div>`).join('');

  const pathsHtml = data.attackPaths.map((p) => `
    <div class="finding">
      <div class="fhead"><strong>${esc(p.source_ref)} → ${esc(p.target_ref)}</strong><span>${p.length} hops</span></div>
      <ol>${p.hops.map((h) => `<li><code>${esc(h.ref)}</code> — ${esc(h.note)}</li>`).join('')}</ol>
      ${p.blocked_by.length ? `<p class="muted">Blocked by: ${esc(p.blocked_by.join('; '))}</p>` : ''}
    </div>`).join('');

  const caHtml = data.caPolicies.map((p) => {
    const pg = gaps.filter((g) => g.policy.id === p.id);
    return `
    <div class="finding">
      <div class="fhead"><strong>${esc(p.display_name)}</strong><code>${esc(p.policy_id)}</code><span>${esc(p.state)}</span></div>
      ${pg.length === 0 ? '<p class="muted">No bypass gaps identified.</p>' : pg.map((g) => `
        <p><span class="sev" style="color:${sevColor[g.severity]}">${esc(g.severity)}</span> <strong>${esc(g.gap)}</strong> — ${esc(g.detail)}</p>`).join('')}
    </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Stratus Identity Report — ${esc(data.scan.tenant_label)}</title>
<style>
  body{font-family:system-ui,sans-serif;background:#0f172a;color:#cbd5e1;margin:0;padding:2rem;line-height:1.5}
  h1{color:#f1f5f9;font-size:1.5rem;margin:0} h2{color:#f1f5f9;font-size:1.15rem;margin-top:2rem;border-bottom:1px solid #334155;padding-bottom:.4rem}
  code{font-family:ui-monospace,monospace;font-size:.8rem;background:#1e293b;padding:.1rem .35rem;border-radius:3px;color:#94a3b8}
  .meta{color:#64748b;font-size:.85rem;margin-top:.25rem} .score{font-size:2.2rem;font-weight:700;margin:.5rem 0}
  .finding{background:#131c31;border:1px solid #243154;border-radius:8px;padding:1rem;margin-bottom:1rem}
  .fhead{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap} .fhead strong{color:#f1f5f9}
  .sev{text-transform:uppercase;font-size:.7rem;font-weight:700;letter-spacing:.05em}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:.75rem}
  h4{margin:0 0 .3rem;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;color:#64748b}
  ul,ol{margin:.2rem 0;padding-left:1.2rem} li{margin:.15rem 0}
  p{margin:.4rem 0} .muted{color:#64748b;font-size:.85rem}
</style></head><body>
<h1>Stratus Identity Report</h1>
<div class="meta">${esc(data.scan.tenant_label)} · snapshot ${esc(new Date(data.scan.captured_at).toLocaleString())}</div>
<div class="score" style="color:${score.score >= 75 ? '#34d399' : score.score >= 50 ? '#fbbf24' : '#f87171'}">${score.score} <span style="font-size:1rem">${score.grade}</span></div>
<p class="meta">${bySev.critical} critical · ${bySev.high} high · ${bySev.medium} medium · ${bySev.low + bySev.info} low/info open findings</p>

<h2>Findings</h2>
${findingsHtml || '<p class="muted">No open findings.</p>'}

<h2>Attack Paths</h2>
${pathsHtml || '<p class="muted">No attack paths identified.</p>'}

<h2>Conditional Access Audit</h2>
${caHtml}
</body></html>`;
}

export function ReportView({ data }: { data: EnvironmentData }) {
  const score = postureScore(data.findings);
  const bySev = countBySeverity(data.findings);

  function download() {
    const html = buildReportHtml(data);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stratus-report-${data.scan.tenant_label}-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Report</h1>
        <p className="mt-1 text-sm text-slate-500">A self-contained HTML findings document, suitable for sharing with leadership or auditors.</p>
      </div>

      <Panel title="Report contents" icon={<FileText size={16} className="text-slate-500" />}>
        <ul className="space-y-2 text-sm text-slate-400">
          <li>Posture score <strong className="text-slate-200">{score.score} ({score.grade})</strong> with severity breakdown</li>
          <li>All {bySev.critical + bySev.high + bySev.medium + bySev.low + bySev.info} findings with evidence and remediation</li>
          <li>{data.attackPaths.length} attack paths with full hop detail</li>
          <li>Conditional Access audit for {data.caPolicies.length} policies</li>
        </ul>
        <button
          onClick={download}
          className="mt-4 inline-flex items-center gap-2 rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-500"
        >
          <Download size={16} /> Download HTML report
        </button>
      </Panel>
    </div>
  );
}
