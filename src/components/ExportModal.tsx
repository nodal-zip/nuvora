import React, { useState } from 'react';
import { Download, ShieldAlert, X } from 'lucide-react';
import { buildExportedPdfBytes, parsePageRange, triggerPdfDownload } from '../lib/pdfExport';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { PdfDocumentMeta } from '../types/nuvora';

interface ExportModalProps {
  doc: PdfDocumentMeta;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ doc, onClose }) => {
  const annotations = useNuvoraStore((s) => s.annotationsByDoc[doc.id]) || [];
  const addToast = useNuvoraStore((s) => s.addToast);

  const [fileName, setFileName] = useState(`${doc.name}-annotated`);
  const [flattenAnnotations, setFlattenAnnotations] = useState(true);
  const [pageScope, setPageScope] = useState<'all' | 'range'>('all');
  const [rangeText, setRangeText] = useState(`1-${doc.pages.length}`);
  const [exporting, setExporting] = useState(false);

  const hasBlackout = annotations.some((a) => a.type === 'blackout');

  const handleExport = async () => {
    setExporting(true);
    try {
      const selectedIndices =
        pageScope === 'range' ? parsePageRange(rangeText, doc.pages.length) : undefined;
      if (pageScope === 'range' && (!selectedIndices || selectedIndices.length === 0)) {
        addToast('Please enter a valid page range (e.g. 1-3, 5)', 'error');
        setExporting(false);
        return;
      }

      const bytes = await buildExportedPdfBytes({
        docMeta: doc,
        annotations,
        flattenAnnotations,
        selectedPageIndices: selectedIndices,
      });

      triggerPdfDownload(bytes, fileName.trim() || `${doc.name}-export`);
      addToast('PDF exported! Your original file remains untouched.', 'success');
      onClose();
    } catch (err) {
      console.error(err);
      addToast('Failed to export PDF. Encrypted PDFs cannot be modified by pdf-lib.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Export PDF</h3>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Output file name</label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-sky-400 outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={flattenAnnotations}
              onChange={(e) => setFlattenAnnotations(e.target.checked)}
              className="mt-0.5 rounded text-sky-600"
            />
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Flatten annotations into PDF</div>
              <div className="text-slate-500">Embeds drawings, highlights, text, shapes, and sticky notes directly on pages.</div>
            </div>
          </label>

          <div className="space-y-2">
            <div className="font-medium text-slate-700 dark:text-slate-300">Pages to export</div>
            <div className="flex gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={pageScope === 'all'} onChange={() => setPageScope('all')} />
                <span>All pages ({doc.pages.length})</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={pageScope === 'range'} onChange={() => setPageScope('range')} />
                <span>Custom range</span>
              </label>
            </div>
            {pageScope === 'range' && (
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="e.g. 1-4, 6, 9-12"
                className="w-full px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
              />
            )}
          </div>

          {hasBlackout && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Note: Blackout annotations are <strong>Visual Only</strong> and do not strip underlying PDF text streams.
              </span>
            </div>
          )}

          <div className="text-[11px] text-slate-400">
            Your original PDF remains preserved in Nuvora&apos;s local storage.
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
