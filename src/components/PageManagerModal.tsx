import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Copy,
  Download,
  FilePlus2,
  GripVertical,
  LayoutGrid,
  List,
  Plus,
  Replace,
  RotateCw,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { buildExportedPdfBytes, parsePageRange, triggerPdfDownload } from '../lib/pdfExport';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { PdfDocumentMeta } from '../types/nuvora';
import { PdfPageCanvas } from './PdfPageCanvas';

interface PageManagerModalProps {
  doc: PdfDocumentMeta;
  onClose: () => void;
}

export const PageManagerModal: React.FC<PageManagerModalProps> = ({ doc, onClose }) => {
  const annotations = useNuvoraStore((s) => s.annotationsByDoc[doc.id]) || [];
  const updateDocumentPages = useNuvoraStore((s) => s.updateDocumentPages);
  const rotatePages = useNuvoraStore((s) => s.rotatePages);
  const duplicatePages = useNuvoraStore((s) => s.duplicatePages);
  const deletePages = useNuvoraStore((s) => s.deletePages);
  const insertBlankPage = useNuvoraStore((s) => s.insertBlankPage);
  const replacePageFromFile = useNuvoraStore((s) => s.replacePageFromFile);
  const importPagesFromFile = useNuvoraStore((s) => s.importPagesFromFile);
  const addToast = useNuvoraStore((s) => s.addToast);

  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [rangeInput, setRangeInput] = useState('');

  const replaceInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetIdx = useRef<number>(0);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAll = () => {
    if (selectedIds.length === doc.pages.length) setSelectedIds([]);
    else setSelectedIds(doc.pages.map((p) => p.id));
  };

  const handleDrop = async (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const next = [...doc.pages];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    setDragIndex(null);
    await updateDocumentPages(doc.id, next, 'Reordered pages');
  };

  const handleExportSelectedOrRange = async (customRange?: string) => {
    let indices: number[] = [];
    if (customRange && customRange.trim()) {
      indices = parsePageRange(customRange, doc.pages.length);
    } else if (selectedIds.length > 0) {
      const set = new Set(selectedIds);
      indices = doc.pages.map((p, i) => (set.has(p.id) ? i + 1 : -1)).filter((i) => i > 0);
    }
    if (indices.length === 0) {
      addToast('Select pages or enter a valid page range (e.g. 1-3, 5)', 'error');
      return;
    }
    try {
      const bytes = await buildExportedPdfBytes({
        docMeta: doc,
        annotations,
        flattenAnnotations: true,
        selectedPageIndices: indices,
      });
      triggerPdfDownload(bytes, `${doc.name}-extracted-${indices.length}p.pdf`);
      addToast(`Exported ${indices.length} page(s)`, 'success');
    } catch (err) {
      console.error(err);
      addToast('Export failed', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <input
          ref={replaceInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await replacePageFromFile(doc.id, replaceTargetIdx.current, file);
            e.target.value = '';
          }}
        />
        <input
          ref={importInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await importPagesFromFile(doc.id, file, doc.pages.length - 1);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Page Manager — {doc.name}
            </h2>
            <p className="text-xs text-slate-500">
              Drag cards to reorder • {doc.pages.length} total pages • {selectedIds.length} selected
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setView('grid')}
                className={`p-1.5 rounded-md ${view === 'grid' ? 'bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-500'}`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                className={`p-1.5 rounded-md ${view === 'list' ? 'bg-white dark:bg-slate-700 shadow-xs' : 'text-slate-500'}`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bulk Action Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={selectAll}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-sky-400"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{selectedIds.length === doc.pages.length ? 'Deselect All' : 'Select All'}</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => rotatePages(doc.id, selectedIds, 90)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => duplicatePages(doc.id, selectedIds)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={async () => {
              await deletePages(doc.id, selectedIds);
              setSelectedIds([]);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900 text-rose-600 disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={() => insertBlankPage(doc.id, doc.pages.length - 1)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Insert Blank</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Import PDF Pages</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => handleExportSelectedOrRange()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 text-white font-medium disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Selected</span>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="Split range e.g. 1-4, 7"
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none w-40"
            />
            <button
              type="button"
              onClick={() => handleExportSelectedOrRange(rangeInput)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-medium"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Extract</span>
            </button>
          </div>
        </div>

        {/* Pages Grid / List */}
        <div className="flex-1 overflow-y-auto p-5">
          {view === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {doc.pages.map((pg, idx) => {
                const isSel = selectedIds.includes(pg.id);
                return (
                  <div
                    key={pg.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    onClick={() => toggleSelect(pg.id)}
                    className={`group rounded-xl p-2.5 border transition-all cursor-pointer flex flex-col items-center ${
                      isSel
                        ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/30 ring-2 ring-sky-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between mb-1.5 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1 font-semibold">
                        <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab" />
                        Page {idx + 1}
                      </span>
                      <input type="checkbox" checked={isSel} readOnly className="rounded text-sky-600" />
                    </div>

                    <PdfPageCanvas
                      documentId={doc.id}
                      originalBlobId={doc.originalBlobId}
                      page={pg}
                      fitMode="page"
                      zoom={1}
                      maxWidth={155}
                      maxHeight={200}
                      interactive={false}
                      showAnnotations={false}
                    />

                    <div
                      className="mt-2 flex items-center gap-1 opacity-80 group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Rotate 90°"
                        onClick={() => rotatePages(doc.id, [pg.id], 90)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate"
                        onClick={() => duplicatePages(doc.id, [pg.id])}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Insert blank after"
                        onClick={() => insertBlankPage(doc.id, idx)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Replace page with PDF"
                        onClick={() => {
                          replaceTargetIdx.current = idx;
                          replaceInputRef.current?.click();
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Replace className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete page"
                        onClick={() => deletePages(doc.id, [pg.id])}
                        className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {doc.pages.map((pg, idx) => {
                const isSel = selectedIds.includes(pg.id);
                return (
                  <div
                    key={pg.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    onClick={() => toggleSelect(pg.id)}
                    className={`flex items-center justify-between gap-4 p-2.5 rounded-xl border cursor-pointer ${
                      isSel
                        ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <GripVertical className="w-4 h-4 text-slate-400 cursor-grab" />
                      <input type="checkbox" checked={isSel} readOnly className="rounded text-sky-600" />
                      <span className="text-sm font-medium">
                        Page {idx + 1}{' '}
                        <span className="text-xs text-slate-400">
                          ({pg.kind === 'blank' ? 'Blank' : `Source p.${pg.sourcePageNumber}`}, {pg.rotation}°)
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => rotatePages(doc.id, [pg.id], 90)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700">
                        <RotateCw className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => duplicatePages(doc.id, [pg.id])} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => deletePages(doc.id, [pg.id])} className="p-1.5 rounded text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
