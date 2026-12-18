import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileUp, Loader2, X } from 'lucide-react';
import { validateSnapshot, type SnapshotPayload } from '@/lib/snapshotSchema';
import { importSnapshot } from '@/lib/importSnapshot';

const EXAMPLE = `{
  "tenant_label": "my-tenant",
  "cloud": "entra",
  "captured_at": "2026-12-18T09:00:00Z",
  "notes": "Example import",
  "principals": [
    { "ref": "u-jane", "display_name": "Jane Doe", "kind": "user",
      "is_privileged": true, "legacy_auth_enabled": false,
      "mfa_registered": true, "risk_factors": ["global_admin"] }
  ],
  "role_assignments": [
    { "principal_ref": "u-jane", "role_name": "Global Administrator", "scope": "/" }
  ],
  "ca_policies": [
    { "policy_id": "ca-100", "display_name": "Require MFA", "state": "enabled",
      "conditions": { "client_apps": ["browser"] },
      "grant_controls": ["mfa"],
      "scope_users": [{ "type": "all" }] }
  ],
  "findings": [
    { "title": "Example finding", "severity": "medium", "category": "posture",
      "target_ref": "u-jane", "description": "What is wrong and why.",
      "evidence": ["principals/u-jane:..."], "remediation": "What to do." }
  ]
}`;

export function ImportDialog({ open, onClose, onImported }: {
  open: boolean;
  onClose: () => void;
  onImported: (scanId: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<'idle' | 'validating' | 'importing' | 'done' | 'error'>('idle');
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [dragOver, setDragOver] = useState(false);

  if (!open) return null;

  function reset() {
    setPhase('idle');
    setErrors([]);
    setMessage('');
  }

  async function handlePayload(raw: string) {
    setPhase('validating');
    setErrors([]);
    setMessage('');

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      setPhase('error');
      setErrors([`Invalid JSON: ${e instanceof Error ? e.message : String(e)}`]);
      return;
    }

    const result = validateSnapshot(parsed);
    if (!result.ok) {
      setPhase('error');
      setErrors(result.errors);
      return;
    }

    setPhase('importing');
    const imported = await importSnapshot(result.value as SnapshotPayload);
    if (imported.ok) {
      setPhase('done');
      setMessage('Snapshot imported and added to the switcher.');
      setTimeout(() => {
        onImported(imported.scanId);
        reset();
        onClose();
      }, 900);
    } else {
      setPhase('error');
      setErrors([imported.message]);
    }
  }

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      setPhase('error');
      setErrors(['Please choose a .json file.']);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => handlePayload(String(reader.result));
    reader.onerror = () => {
      setPhase('error');
      setErrors(['Could not read the file.']);
    };
    reader.readAsText(file);
  }

  function downloadExample() {
    const blob = new Blob([EXAMPLE], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stratus-snapshot-template.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-lg border border-surface-700 bg-surface-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-surface-700 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <FileUp size={16} className="text-sky-400" /> Import tenant snapshot
          </h2>
          <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-surface-800 hover:text-slate-300">
            <X size={16} />
          </button>
        </header>

        <div className="space-y-4 p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileRef.current?.click()}
            className={`cursor-pointer rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
              dragOver ? 'border-sky-500 bg-sky-500/10' : 'border-surface-700 hover:border-surface-700/80 hover:bg-surface-850'
            }`}
          >
            <FileUp size={24} className="mx-auto text-slate-500" />
            <p className="mt-2 text-sm text-slate-300">Drop a .json snapshot here, or click to browse</p>
            <p className="mt-1 text-xs text-slate-500">
              Expects tenant_label, cloud, principals; optional role_assignments, trust_edges, ca_policies,
              consent_grants, audit_events, findings, attack_paths, detections.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          <details className="rounded border border-surface-700 bg-surface-850">
            <summary className="cursor-pointer px-4 py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200">
              …or paste JSON directly
            </summary>
            <textarea
              id="paste-json"
              rows={6}
              placeholder="Paste snapshot JSON here, then press Import below"
              className="mono w-full resize-y border-t border-surface-700 bg-surface-900 px-4 py-3 text-xs text-slate-300 outline-none placeholder:text-slate-600"
            />
            <div className="border-t border-surface-700 px-4 py-2.5">
              <button
                onClick={() => {
                  const el = document.getElementById('paste-json') as HTMLTextAreaElement | null;
                  if (el?.value) handlePayload(el.value);
                }}
                className="rounded bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
              >
                Import pasted JSON
              </button>
            </div>
          </details>

          {phase === 'validating' && (
            <div className="flex items-center gap-2 text-sm text-sky-300">
              <Loader2 size={15} className="animate-spin" /> Validating…
            </div>
          )}
          {phase === 'importing' && (
            <div className="flex items-center gap-2 text-sm text-sky-300">
              <Loader2 size={15} className="animate-spin" /> Importing…
            </div>
          )}
          {phase === 'done' && (
            <div className="flex items-center gap-2 text-sm text-emerald-300">
              <CheckCircle2 size={15} /> {message}
            </div>
          )}
          {phase === 'error' && (
            <div className="rounded border border-red-500/40 bg-red-500/10 p-3">
              <div className="flex items-center gap-2 text-sm font-medium text-red-300">
                <AlertCircle size={15} /> Could not import
              </div>
              <ul className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto">
                {errors.map((e, i) => (
                  <li key={i} className="mono text-xs text-red-200/80">{e}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-surface-700 pt-4">
            <button
              onClick={downloadExample}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
            >
              <Download size={13} /> Download example template
            </button>
            <button
              onClick={onClose}
              className="rounded border border-surface-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-surface-800"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
