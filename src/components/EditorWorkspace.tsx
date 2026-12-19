import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Circle,
  Columns2,
  Download,
  Droplets,
  Eraser,
  EyeOff,
  File,
  Hand,
  Highlighter,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Maximize,
  Minus,
  MousePointer2,
  PanelLeft,
  Pen,
  Presentation,
  Redo2,
  Rows3,
  Search,
  SlidersHorizontal,
  Square,
  StickyNote,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { searchPdfText } from '../lib/pdfEngine';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { AnnotationTool, PageDescriptor, PdfDocumentMeta, ViewMode } from '../types/nuvora';
import { ExportModal } from './ExportModal';
import { FocusModeToolbar } from './FocusModeToolbar';
import { NotesBookmarksPanel } from './NotesBookmarksPanel';
import { PageManagerModal } from './PageManagerModal';
import { PdfPageCanvas } from './PdfPageCanvas';
import { PresentationMode } from './PresentationMode';
import { VersionHistoryPanel } from './VersionHistoryPanel';

const ALL_TOOLS: Array<{ id: AnnotationTool; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'select', label: 'Select / Move', icon: MousePointer2 },
  { id: 'pan', label: 'Hand / Pan', icon: Hand },
  { id: 'pen', label: 'Pen', icon: Pen },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'text', label: 'Text Box', icon: Type },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { id: 'sticky', label: 'Sticky Note', icon: StickyNote },
  { id: 'underline', label: 'Underline', icon: Underline },
  { id: 'strikethrough', label: 'Strikethrough', icon: Strikethrough },
  { id: 'image', label: 'Insert Image', icon: ImageIcon },
  { id: 'blur', label: 'Blur (Visual)', icon: Droplets },
  { id: 'whiteout', label: 'Whiteout', icon: Square },
  { id: 'blackout', label: 'Blackout (Visual Only)', icon: EyeOff },
];

const LazyThumbnail: React.FC<{
  doc: PdfDocumentMeta;
  page: PageDescriptor;
  index: number;
  active: boolean;
  width: number;
  onClick: () => void;
}> = ({ doc, page, index, active, width, onClick }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(index < 8);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={`w-full flex flex-col items-center p-2 rounded-xl border transition-all ${
        active
          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 ring-1 ring-sky-500/30'
          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
      }`}
    >
      {visible ? (
        <PdfPageCanvas
          documentId={doc.id}
          originalBlobId={doc.originalBlobId}
          page={page}
          fitMode="width"
          zoom={1}
          maxWidth={width}
          maxHeight={width * 1.6}
          interactive={false}
          showAnnotations={false}
        />
      ) : (
        <div
          style={{ width, height: Math.round(width * 1.35) }}
          className="bg-slate-200/70 dark:bg-slate-800 rounded-xs animate-pulse"
        />
      )}
      <span className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">{index + 1}</span>
    </button>
  );
};

export const EditorWorkspace: React.FC = () => {
  const activeTabId = useNuvoraStore((s) => s.activeTabId);
  const openTabs = useNuvoraStore((s) => s.openTabs);
  const documents = useNuvoraStore((s) => s.documents);

  const activeTool = useNuvoraStore((s) => s.activeTool);
  const setActiveTool = useNuvoraStore((s) => s.setActiveTool);
  const toolColor = useNuvoraStore((s) => s.toolColor);
  const setToolColor = useNuvoraStore((s) => s.setToolColor);
  const toolStrokeWidth = useNuvoraStore((s) => s.toolStrokeWidth);
  const setToolStrokeWidth = useNuvoraStore((s) => s.setToolStrokeWidth);
  const toolOpacity = useNuvoraStore((s) => s.toolOpacity);
  const setToolOpacity = useNuvoraStore((s) => s.setToolOpacity);

  const thumbnailSidebarOpen = useNuvoraStore((s) => s.thumbnailSidebarOpen);
  const setThumbnailSidebarOpen = useNuvoraStore((s) => s.setThumbnailSidebarOpen);
  const thumbnailSize = useNuvoraStore((s) => s.thumbnailSize);
  const setThumbnailSize = useNuvoraStore((s) => s.setThumbnailSize);
  const rightPanelTab = useNuvoraStore((s) => s.rightPanelTab);
  const setRightPanelTab = useNuvoraStore((s) => s.setRightPanelTab);

  const focusMode = useNuvoraStore((s) => s.focusMode);
  const setFocusMode = useNuvoraStore((s) => s.setFocusMode);
  const presentationMode = useNuvoraStore((s) => s.presentationMode);
  const setPresentationMode = useNuvoraStore((s) => s.setPresentationMode);
  const pageManagerOpen = useNuvoraStore((s) => s.pageManagerOpen);
  const setPageManagerOpen = useNuvoraStore((s) => s.setPageManagerOpen);
  const exportModalOpen = useNuvoraStore((s) => s.exportModalOpen);
  const setExportModalOpen = useNuvoraStore((s) => s.setExportModalOpen);
  const searchBarOpen = useNuvoraStore((s) => s.searchBarOpen);
  const setSearchBarOpen = useNuvoraStore((s) => s.setSearchBarOpen);

  const setTabPage = useNuvoraStore((s) => s.setTabPage);
  const setTabViewMode = useNuvoraStore((s) => s.setTabViewMode);
  const setTabFitMode = useNuvoraStore((s) => s.setTabFitMode);
  const setTabZoom = useNuvoraStore((s) => s.setTabZoom);
  const undo = useNuvoraStore((s) => s.undo);
  const redo = useNuvoraStore((s) => s.redo);

  const tab = openTabs.find((t) => t.documentId === activeTabId);
  const doc = documents.find((d) => d.id === activeTabId);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 860, height: 680 });
  const [pageInput, setPageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [searching, setSearching] = useState(false);

  // ResizeObserver for responsive fit-to-page without cropping (PRD Section 7)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({
        width: Math.max(280, Math.floor(rect.width - 40)),
        height: Math.max(280, Math.floor(rect.height - 40)),
      });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [thumbnailSidebarOpen, rightPanelTab, focusMode]);

  if (!doc || !tab) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
        Select a PDF from your workspace to start studying.
      </div>
    );
  }

  const currentPageDesc = doc.pages[tab.currentPage - 1] || doc.pages[0];
  const thumbWidth = thumbnailSize === 'sm' ? 96 : thumbnailSize === 'lg' ? 168 : 132;

  const runSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchMatches([]);
      return;
    }
    setSearching(true);
    const hits: number[] = [];
    for (let i = 0; i < doc.pages.length; i++) {
      const pg = doc.pages[i];
      if (pg.kind === 'source' && pg.sourcePageNumber) {
        const found = await searchPdfText(pg.blobId || doc.originalBlobId, pg.sourcePageNumber, searchQuery);
        if (found) hits.push(i + 1);
      }
    }
    setSearchMatches(hits);
    if (hits.length > 0) setTabPage(doc.id, hits[0]);
    setSearching(false);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-100 dark:bg-slate-950 relative">
      {/* Primary Editor Toolbar (Hidden in Focus Mode) */}
      {!focusMode && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2.5 py-1.5 flex flex-col gap-1.5 shrink-0">
          {/* Row 1: Navigation, View Modes, Zoom, Modes, Export */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setThumbnailSidebarOpen(!thumbnailSidebarOpen)}
                className={`p-1.5 rounded-lg ${
                  thumbnailSidebarOpen
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Toggle Thumbnails"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                {(
                  [
                    { id: 'single', label: 'Single Page', icon: File },
                    { id: 'continuous', label: 'Continuous Scroll', icon: Rows3 },
                    { id: 'two-page', label: 'Two-Page Spread', icon: Columns2 },
                    { id: 'grid', label: 'Grid / Slide Sorter', icon: LayoutGrid },
                  ] as Array<{ id: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTabViewMode(doc.id, m.id)}
                      className={`p-1.5 rounded-md transition-colors ${
                        tab.viewMode === m.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                      title={m.label}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1" />

              {/* Page Navigation */}
              <button
                type="button"
                disabled={tab.currentPage <= 1}
                onClick={() => setTabPage(doc.id, tab.currentPage - 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = parseInt(pageInput, 10);
                  if (!isNaN(num)) setTabPage(doc.id, num);
                  setPageInput('');
                }}
                className="flex items-center gap-1 text-xs"
              >
                <input
                  type="text"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  placeholder={`${tab.currentPage}`}
                  className="w-10 text-center py-1 rounded-md bg-slate-100 dark:bg-slate-800 outline-none font-medium tabular-nums"
                />
                <span className="text-slate-400">/ {doc.pages.length}</span>
              </form>

              <button
                type="button"
                disabled={tab.currentPage >= doc.pages.length}
                onClick={() => setTabPage(doc.id, tab.currentPage + 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Zoom & Fit Controls */}
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setTabZoom(doc.id, tab.zoom - 0.15)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="w-11 text-center font-medium tabular-nums text-slate-600 dark:text-slate-300">
                {tab.fitMode === 'page' ? 'Fit' : tab.fitMode === 'width' ? 'Width' : `${Math.round(tab.zoom * 100)}%`}
              </span>
              <button
                type="button"
                onClick={() => setTabZoom(doc.id, tab.zoom + 0.15)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setTabFitMode(doc.id, tab.fitMode === 'page' ? 'width' : 'page')}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
                title="Toggle Fit-to-Page / Fit-to-Width"
              >
                {tab.fitMode === 'page' ? 'Fit Page' : 'Fit Width'}
              </button>
              <button
                type="button"
                onClick={() => setSearchBarOpen(!searchBarOpen)}
                className={`p-1.5 rounded-lg ${
                  searchBarOpen ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-600' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Search in PDF (Ctrl+F)"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {/* Modes, Panels & Export */}
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setPageManagerOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                title="Page Manager (Reorder, Rotate, Split, Extract, Replace)"
              >
                <Layers className="w-3.5 h-3.5 text-sky-500" />
                <span className="hidden xl:inline">Pages</span>
              </button>

              <button
                type="button"
                onClick={() => setFocusMode(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                title="Teacher / Focus Mode (in-app distraction-free layout)"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden lg:inline">Focus</span>
              </button>

              <button
                type="button"
                onClick={() => setPresentationMode(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                title="Presentation Mode (Fullscreen Stage)"
              >
                <Presentation className="w-3.5 h-3.5 text-violet-500" />
                <span className="hidden xl:inline">Present</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
                  else document.exitFullscreen?.().catch(() => {});
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Browser Fullscreen"
              >
                <Maximize className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-0.5" />

              {(
                [
                  { id: 'notes', label: 'Notes', icon: StickyNote },
                  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
                  { id: 'versions', label: 'Version History', icon: History },
                  { id: 'properties', label: 'Tool Properties', icon: SlidersHorizontal },
                ] as const
              ).map((p) => {
                const Icon = p.icon;
                const active = rightPanelTab === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRightPanelTab(active ? 'none' : p.id)}
                    className={`p-1.5 rounded-lg ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={p.label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setExportModalOpen(true)}
                className="ml-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Row 2: Annotation Tools & Undo/Redo */}
          <div className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-slate-100 dark:border-slate-800/80">
            {ALL_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={tool.label}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden 2xl:inline">{tool.label.split(' ')[0]}</span>
                </button>
              );
            })}

            <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1 shrink-0" />

            {/* Quick color swatches */}
            <div className="flex items-center gap-1 shrink-0">
              {['#0ea5e9', '#ef4444', '#10b981', '#f59e0b', '#facc15', '#0f172a'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setToolColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-4 h-4 rounded-full border ${
                    toolColor === c ? 'ring-2 ring-sky-500 ring-offset-1' : 'border-slate-300 dark:border-slate-600'
                  }`}
                  title={`Color ${c}`}
                />
              ))}
            </div>

            <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => undo(doc.id)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => redo(doc.id)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search Bar Overlay */}
      {searchBarOpen && (
        <div className="absolute top-3 right-4 z-30 flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder="Search text in PDF..."
            className="bg-transparent outline-none w-44"
          />
          <button
            type="button"
            onClick={runSearch}
            className="px-2 py-1 rounded-md bg-sky-600 text-white font-medium"
          >
            {searching ? '...' : 'Find'}
          </button>
          {searchMatches.length > 0 && (
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <span>{searchMatches.length} pg</span>
              {searchMatches.slice(0, 4).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTabPage(doc.id, p)}
                  className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 text-sky-600"
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setSearchBarOpen(false)} className="text-slate-400 hover:text-slate-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace: Thumbnails | PDF Stage | Right Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Thumbnail Sidebar */}
        {!focusMode && thumbnailSidebarOpen && (
          <aside className="w-48 lg:w-52 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 hidden sm:flex">
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-500 uppercase tracking-wider">Pages</span>
              <div className="flex gap-1">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setThumbnailSize(sz)}
                    className={`px-1.5 py-0.5 rounded uppercase ${
                      thumbnailSize === sz
                        ? 'bg-sky-100 dark:bg-sky-900 text-sky-700 dark:text-sky-300 font-semibold'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {sz[0]}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {doc.pages.map((pg, idx) => (
                <LazyThumbnail
                  key={pg.id}
                  doc={doc}
                  page={pg}
                  index={idx}
                  active={tab.currentPage === idx + 1}
                  width={thumbWidth}
                  onClick={() => setTabPage(doc.id, idx + 1)}
                />
              ))}
            </div>
          </aside>
        )}

        {/* PDF Stage */}
        <div ref={stageRef} className="flex-1 overflow-auto p-5 flex justify-center">
          {tab.viewMode === 'single' && currentPageDesc && (
            <div className="m-auto flex flex-col items-center">
              <PdfPageCanvas
                documentId={doc.id}
                originalBlobId={doc.originalBlobId}
                page={currentPageDesc}
                fitMode={tab.fitMode}
                zoom={tab.zoom}
                maxWidth={stageSize.width}
                maxHeight={stageSize.height}
                interactive={true}
              />
            </div>
          )}

          {tab.viewMode === 'two-page' && (
            <div className="m-auto flex flex-wrap lg:flex-nowrap items-start justify-center gap-4">
              {doc.pages.slice(tab.currentPage - 1, tab.currentPage + 1).map((pg) => (
                <PdfPageCanvas
                  key={pg.id}
                  documentId={doc.id}
                  originalBlobId={doc.originalBlobId}
                  page={pg}
                  fitMode={tab.fitMode}
                  zoom={tab.zoom}
                  maxWidth={Math.floor((stageSize.width - 20) / 2)}
                  maxHeight={stageSize.height}
                  interactive={true}
                />
              ))}
            </div>
          )}

          {tab.viewMode === 'continuous' && (
            <div className="flex flex-col items-center gap-6 pb-16">
              {doc.pages.map((pg, idx) => (
                <div key={pg.id} className="flex flex-col items-center gap-1.5">
                  <PdfPageCanvas
                    documentId={doc.id}
                    originalBlobId={doc.originalBlobId}
                    page={pg}
                    fitMode={tab.fitMode === 'page' ? 'width' : tab.fitMode}
                    zoom={tab.zoom}
                    maxWidth={Math.min(stageSize.width, 960)}
                    maxHeight={stageSize.height}
                    interactive={true}
                  />
                  <span className="text-[11px] text-slate-400">Page {idx + 1}</span>
                </div>
              ))}
            </div>
          )}

          {tab.viewMode === 'grid' && (
            <div className="w-full max-w-6xl grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 self-start pb-12">
              {doc.pages.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    setTabPage(doc.id, idx + 1);
                    setTabViewMode(doc.id, 'single');
                  }}
                  className={`flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-slate-900 border transition-all hover:shadow-md ${
                    tab.currentPage === idx + 1
                      ? 'border-sky-500 ring-2 ring-sky-500/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <PdfPageCanvas
                    documentId={doc.id}
                    originalBlobId={doc.originalBlobId}
                    page={pg}
                    fitMode="page"
                    zoom={1}
                    maxWidth={165}
                    maxHeight={220}
                    interactive={false}
                    showAnnotations={true}
                  />
                  <span className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">Page {idx + 1}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Side Panel (Notes / Bookmarks / Versions / Properties) */}
        {!focusMode && rightPanelTab !== 'none' && (
          <aside className="w-72 lg:w-80 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0">
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {rightPanelTab === 'notes'
                  ? 'Study Notes'
                  : rightPanelTab === 'bookmarks'
                  ? 'Bookmarks'
                  : rightPanelTab === 'versions'
                  ? 'Version History'
                  : 'Tool Properties'}
              </span>
              <button
                type="button"
                onClick={() => setRightPanelTab('none')}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden">
              {(rightPanelTab === 'notes' || rightPanelTab === 'bookmarks') && (
                <NotesBookmarksPanel
                  documentId={doc.id}
                  currentPage={tab.currentPage}
                  currentPageId={currentPageDesc?.id || ''}
                  mode={rightPanelTab}
                />
              )}

              {rightPanelTab === 'versions' && <VersionHistoryPanel documentId={doc.id} />}

              {rightPanelTab === 'properties' && (
                <div className="p-4 space-y-5 text-xs">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-2">Annotation Color</label>
                    <div className="flex flex-wrap gap-2">
                      {['#0ea5e9', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#facc15', '#ffffff', '#0f172a'].map(
                        (c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setToolColor(c)}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-full border ${
                              toolColor === c ? 'ring-2 ring-sky-500 ring-offset-2' : 'border-slate-300 dark:border-slate-600'
                            }`}
                          />
                        )
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Stroke Thickness ({toolStrokeWidth}px)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={18}
                      value={toolStrokeWidth}
                      onChange={(e) => setToolStrokeWidth(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                  {activeTool === 'blackout' && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      <strong>Blackout (Visual Only):</strong> Covers content visually; underlying PDF text is not removed.
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Focus Mode Floating Toolbar & Drawers */}
      {focusMode && <FocusModeToolbar doc={doc} currentPage={tab.currentPage} />}

      {/* Modals & Presentation Stage */}
      {pageManagerOpen && <PageManagerModal doc={doc} onClose={() => setPageManagerOpen(false)} />}
      {exportModalOpen && <ExportModal doc={doc} onClose={() => setExportModalOpen(false)} />}
      {presentationMode && (
        <PresentationMode doc={doc} initialPage={tab.currentPage} onExit={() => setPresentationMode(false)} />
      )}
    </div>
  );
};
