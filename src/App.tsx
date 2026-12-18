import { useEffect, useState } from 'react';
import { ImportDialog } from '@/components/ImportDialog';
import { Shell, type ViewId } from '@/components/Shell';
import { listScans, loadEnvironment, useEnvironment } from '@/lib/useEnvironment';
import type { EnvironmentData, Scan } from '@/lib/types';
import { PostureView } from '@/views/PostureView';
import { PathsView } from '@/views/PathsView';
import { CaAuditView } from '@/views/CaAuditView';
import { DetectionsView } from '@/views/DetectionsView';
import { ReportView } from '@/views/ReportView';

function App() {
  const [view, setView] = useState<ViewId>('posture');
  const [snapshots, setSnapshots] = useState<Scan[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listScans()
      .then((s) => {
        if (!cancelled) setSnapshots(s);
      })
      .catch(() => {
        /* the main loader surfaces the error; snapshot list is best-effort */
      });
    return () => {
      cancelled = true;
    };
  }, [activeScanId]);

  const env = useEnvironment(activeScanId);
  const [compareData, setCompareData] = useState<EnvironmentData | null>(null);

  function handleImported(scanId: string) {
    setActiveScanId(scanId);
  }

  useEffect(() => {
    let cancelled = false;
    if (env.status !== 'ready') {
      setCompareData(null);
      return;
    }
    // Compare against the most recent snapshot that isn't the active one.
    const other = snapshots.find((s) => s.id !== env.data.scan.id);
    if (!other) {
      setCompareData(null);
      return;
    }
    loadEnvironment(other.id)
      .then((d) => {
        if (!cancelled) setCompareData(d);
      })
      .catch(() => {
        if (!cancelled) setCompareData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [env, snapshots]);

  if (env.status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-950 text-slate-400">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-surface-700 border-t-sky-400" />
          <p className="mt-3 text-sm">Loading environment snapshot...</p>
        </div>
      </div>
    );
  }

  if (env.status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-950 p-6">
        <div className="max-w-md rounded-lg border border-red-500/40 bg-red-500/10 p-6 text-center">
          <h1 className="text-lg font-semibold text-red-300">Failed to load environment</h1>
          <p className="mt-2 text-sm text-red-200/70">{env.message}</p>
        </div>
      </div>
    );
  }

  const { data } = env;

  return (
    <Shell
      view={view}
      onNavigate={setView}
      tenantLabel={data.scan.tenant_label}
      capturedAt={data.scan.captured_at}
      snapshots={snapshots}
      activeScanId={activeScanId ?? data.scan.id}
      onSelectScan={setActiveScanId}
      onOpenImport={() => setImportOpen(true)}
    >
      {view === 'posture' && <PostureView data={data} compare={compareData ?? undefined} />}
      {view === 'paths' && <PathsView data={data} />}
      {view === 'ca' && <CaAuditView data={data} />}
      {view === 'detections' && <DetectionsView data={data} />}
      {view === 'report' && <ReportView data={data} />}
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </Shell>
  );
}

export default App;
