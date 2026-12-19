import React, { useState } from 'react';
import { History, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

interface VersionHistoryPanelProps {
  documentId: string;
}

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({ documentId }) => {
  const versions = useNuvoraStore((s) => s.versionsByDoc[documentId]) || [];
  const doc = useNuvoraStore((s) => s.documents.find((d) => d.id === documentId));
  const createVersionSnapshot = useNuvoraStore((s) => s.createVersionSnapshot);
  const restoreVersionSnapshot = useNuvoraStore((s) => s.restoreVersionSnapshot);

  const [label, setLabel] = useState('');

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1.5 rounded-lg">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Original PDF is preserved non-destructively.</span>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snapshot label (e.g. Before exam)"
            className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 outline-none border border-transparent focus:border-sky-400"
          />
          <button
            type="button"
            onClick={async () => {
              await createVersionSnapshot(documentId, label || `Snapshot ${versions.length + 1}`, false);
              setLabel('');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-500"
            title="Save manual snapshot"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {versions.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No versions recorded yet.</p>
        ) : (
          versions.map((ver) => {
            const isCurrent = doc?.currentVersionId === ver.id;
            return (
              <div
                key={ver.id}
                className={`p-2.5 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {ver.label}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(ver.createdAt).toLocaleString()} • {ver.pages.length}p • {ver.annotations.length} ann.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreVersionSnapshot(documentId, ver.id)}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 shrink-0"
                    title="Non-destructive restore"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
