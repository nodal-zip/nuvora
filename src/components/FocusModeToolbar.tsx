import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eraser,
  EyeOff,
  FileText,
  Hand,
  Highlighter,
  Maximize2,
  Minimize2,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Pen,
  Redo2,
  SlidersHorizontal,
  Square,
  StickyNote,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { AnnotationTool, PdfDocumentMeta } from '../types/nuvora';
import { NotesBookmarksPanel } from './NotesBookmarksPanel';
import { PdfPageCanvas } from './PdfPageCanvas';

interface FocusModeToolbarProps {
  doc: PdfDocumentMeta;
  currentPage: number;
}

const COMPACT_TOOLS: Array<{ id: AnnotationTool; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'pan', label: 'Hand / Pan', icon: Hand },
  { id: 'pen', label: 'Pen', icon: Pen },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { id: 'sticky', label: 'Sticky Note', icon: StickyNote },
  { id: 'blackout', label: 'Blackout (Visual Only)', icon: EyeOff },
];

export const FocusModeToolbar: React.FC<FocusModeToolbarProps> = ({ doc, currentPage }) => {
  const activeTool = useNuvoraStore((s) => s.activeTool);
  const setActiveTool = useNuvoraStore((s) => s.setActiveTool);
  const toolColor = useNuvoraStore((s) => s.toolColor);
  const setToolColor = useNuvoraStore((s) => s.setToolColor);
  const toolStrokeWidth = useNuvoraStore((s) => s.toolStrokeWidth);
  const setToolStrokeWidth = useNuvoraStore((s) => s.setToolStrokeWidth);
  const toolOpacity = useNuvoraStore((s) => s.toolOpacity);
  const setToolOpacity = useNuvoraStore((s) => s.setToolOpacity);
  const setTabPage = useNuvoraStore((s) => s.setTabPage);
  const setFocusMode = useNuvoraStore((s) => s.setFocusMode);
  const undo = useNuvoraStore((s) => s.undo);
  const redo = useNuvoraStore((s) => s.redo);

  const [expanded, setExpanded] = useState(false);
  const [leftDrawer, setLeftDrawer] = useState<'none' | 'pages' | 'bookmarks'>('none');
  const [rightDrawer, setRightDrawer] = useState<'none' | 'properties' | 'notes'>('none');
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  const currentPageDesc = doc.pages[currentPage - 1];

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen denied
    }
  };

  return (
    <>
      {/* Left Slide-out Drawer (Pages / Bookmarks) */}
      {leftDrawer !== 'none' && (
        <div className="fixed left-3 top-16 bottom-20 w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-40 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex gap-1 text-xs">
              <button
                type="button"
                onClick={() => setLeftDrawer('pages')}
                className={`px-2 py-1 rounded-lg font-medium ${
                  leftDrawer === 'pages' ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300' : 'text-slate-500'
                }`}
              >
                Pages
              </button>
              <button
                type="button"
                onClick={() => setLeftDrawer('bookmarks')}
                className={`px-2 py-1 rounded-lg font-medium ${
                  leftDrawer === 'bookmarks' ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300' : 'text-slate-500'
                }`}
              >
                Bookmarks
              </button>
            </div>
            <button type="button" onClick={() => setLeftDrawer('none')} className="p-1 text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          {leftDrawer === 'pages' ? (
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5">
              {doc.pages.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setTabPage(doc.id, idx + 1)}
                  className={`flex flex-col items-center p-1.5 rounded-xl border transition-all ${
                    currentPage === idx + 1
                      ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <PdfPageCanvas
                    documentId={doc.id}
                    originalBlobId={doc.originalBlobId}
                    page={pg}
                    fitMode="width"
                    zoom={1}
                    maxWidth={105}
                    maxHeight={150}
                    interactive={false}
                    showAnnotations={false}
                  />
                  <span className="mt-1 text-[10px] font-medium text-slate-500">{idx + 1}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-1 overflow-hidden">
              <NotesBookmarksPanel
                documentId={doc.id}
                currentPage={currentPage}
                currentPageId={currentPageDesc?.id || ''}
                mode="bookmarks"
              />
            </div>
          )}
        </div>
      )}

      {/* Right Slide-out Drawer (Tool Properties / Notes) */}
      {rightDrawer !== 'none' && (
        <div className="fixed right-3 top-16 bottom-20 w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-40 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex gap-1 text-xs">
              <button
                type="button"
                onClick={() => setRightDrawer('properties')}
                className={`px-2 py-1 rounded-lg font-medium ${
                  rightDrawer === 'properties' ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300' : 'text-slate-500'
                }`}
              >
                Properties
              </button>
              <button
                type="button"
                onClick={() => setRightDrawer('notes')}
                className={`px-2 py-1 rounded-lg font-medium ${
                  rightDrawer === 'notes' ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300' : 'text-slate-500'
                }`}
              >
                Notes
              </button>
            </div>
            <button type="button" onClick={() => setRightDrawer('none')} className="p-1 text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          {rightDrawer === 'properties' ? (
            <div className="p-4 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">Color</label>
                <div className="flex flex-wrap gap-2">
                  {['#0ea5e9', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#facc15', '#ffffff', '#0f172a'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setToolColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border ${
                        toolColor === c ? 'ring-2 ring-sky-500 ring-offset-2' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Stroke Width ({toolStrokeWidth}px)
                </label>
                <input
                  type="range"
                  min={1}
                  max={16}
                  value={toolStrokeWidth}
                  onChange={(e) => setToolStrokeWidth(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Opacity ({Math.round(toolOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={toolOpacity}
                  onChange={(e) => setToolOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-hidden">
              <NotesBookmarksPanel
                documentId={doc.id}
                currentPage={currentPage}
                currentPageId={currentPageDesc?.id || ''}
                mode="notes"
              />
            </div>
          )}
        </div>
      )}

      {/* Floating Focus Mode Toolbar (Bottom Center) — NO page counter in compact mode per PRD 4.3 */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-xl max-w-[95vw] overflow-x-auto">
        <button
          type="button"
          onClick={() => setLeftDrawer(leftDrawer === 'none' ? 'pages' : 'none')}
          className={`p-1.5 rounded-xl transition-colors ${
            leftDrawer !== 'none' ? 'bg-sky-500 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Pages & Bookmarks drawer"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setTabPage(doc.id, currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
          title="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {expanded && (
          <span className="px-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            {currentPage} / {doc.pages.length}
          </span>
        )}

        <button
          type="button"
          onClick={() => setTabPage(doc.id, currentPage + 1)}
          disabled={currentPage >= doc.pages.length}
          className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
          title="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" />

        {(expanded ? COMPACT_TOOLS : COMPACT_TOOLS.slice(0, 6)).map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`p-1.5 rounded-xl transition-colors ${
                active
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={tool.label}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}

        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" />

        <button
          type="button"
          onClick={() => undo(doc.id)}
          className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Undo"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => redo(doc.id)}
          className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Redo"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className={`p-1.5 rounded-xl transition-colors ${
            expanded ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-600' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title={expanded ? 'Compact toolbar' : 'Expand toolbar'}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setRightDrawer(rightDrawer === 'none' ? 'properties' : 'none')}
          className={`p-1.5 rounded-xl transition-colors ${
            rightDrawer !== 'none' ? 'bg-sky-500 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Tool Properties & Notes drawer"
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={toggleBrowserFullscreen}
          className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Toggle browser fullscreen (separate from Focus Mode)"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="ml-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 hover:bg-rose-100"
          title="Exit Focus Mode"
        >
          Exit Focus
        </button>
      </div>
    </>
  );
};
