import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Circle,
  Columns2,
  Copy,
  Download,
  Droplets,
  Eraser,
  EyeOff,
  File,
  FilePlus2,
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
  Plus,
  Presentation,
  Redo2,
  RotateCw,
  Rows3,
  Search,
  SlidersHorizontal,
  Square,
  StickyNote,
  Strikethrough,
  Trash2,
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
  canDelete: boolean;
  onClick: () => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}> = ({ doc, page, index, active, width, canDelete, onClick, onRotate, onDuplicate, onDelete }) => {
  const ref = useRef<HTMLDivElement>(null);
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
    <div
      ref={ref}
      onClick={onClick}
      className={`group w-full flex flex-col items-center p-2 rounded-xl border transition-all cursor-pointer ${
        active
          ? 'border-[#C85A32] bg-[#C85A32]/[0.06] ring-1 ring-[#C85A32]/25'
          : 'border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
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
          className="bg-black/[0.06] dark:bg-white/[0.06] rounded-xs animate-pulse"
        />
      )}

      <div className="mt-1.5 w-full flex items-center justify-between px-1">
        <span className="text-[11px] font-mono text-[#6B6760] dark:text-[#9A968E]">{index + 1}</span>
        <div
          className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onRotate}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[#6B6760] dark:text-[#9A968E]"
            title="Rotate 90°"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[#6B6760] dark:text-[#9A968E]"
            title="Duplicate page"
          >
            <Copy className="w-3 h-3" />
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="p-1 rounded hover:bg-rose-500/15 text-[#6B6760] hover:text-rose-600 dark:text-[#9A968E] dark:hover:text-rose-400"
              title="Delete this page"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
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

  // Direct page operations
  const insertBlankPage = useNuvoraStore((s) => s.insertBlankPage);
  const importPagesFromFile = useNuvoraStore((s) => s.importPagesFromFile);
  const deletePages = useNuvoraStore((s) => s.deletePages);
  const rotatePages = useNuvoraStore((s) => s.rotatePages);
  const duplicatePages = useNuvoraStore((s) => s.duplicatePages);

  const tab = openTabs.find((t) => t.documentId === activeTabId);
  const doc = documents.find((d) => d.id === activeTabId);

  const stageRef = useRef<HTMLDivElement>(null);
  const importPdfInputRef = useRef<HTMLInputElement>(null);

  const [stageSize, setStageSize] = useState({ width: 860, height: 680 });
  const [pageInput, setPageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [searching, setSearching] = useState(false);

  const [panning, setPanning] = useState(false);
  const panOrigin = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({
        width: Math.max(280, Math.floor(rect.width - 48)),
        height: Math.max(280, Math.floor(rect.height - 48)),
      });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [thumbnailSidebarOpen, rightPanelTab, focusMode]);

  if (!doc || !tab) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#6B6760]">
        Select a PDF from your workspace to start studying.
      </div>
    );
  }

  const currentPageDesc = doc.pages[tab.currentPage - 1] || doc.pages[0];
  const thumbWidth = thumbnailSize === 'sm' ? 96 : thumbnailSize === 'lg' ? 160 : 128;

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
    <div className="flex-1 flex flex-col min-h-0 bg-[#EFECE6] dark:bg-[#111110] relative">
      <input
        ref={importPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) await importPagesFromFile(doc.id, file, tab.currentPage - 1);
          e.target.value = '';
        }}
      />

      {/* Clean Studio Toolbar (Hidden in Focus Mode) */}
      {!focusMode && (
        <div className="bg-white/95 dark:bg-[#151514]/95 backdrop-blur-md border-b border-[#E6E3DC] dark:border-white/[0.08] px-3.5 py-2 flex flex-col gap-2 shrink-0">
          {/* Row 1: Navigation, Direct Page Add/Delete, View Modes, Zoom, Studio Modes */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setThumbnailSidebarOpen(!thumbnailSidebarOpen)}
                className={`p-1.5 rounded-lg transition-colors ${
                  thumbnailSidebarOpen
                    ? 'bg-[#141413]/[0.08] dark:bg-white/[0.1] text-[#141413] dark:text-[#F4F3EF]'
                    : 'text-[#6B6760] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
                title="Toggle Pages Sidebar"
              >
                <PanelLeft className="w-4 h-4" strokeWidth={1.6} />
              </button>

              <div className="flex items-center bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] rounded-xl p-0.5">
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
                      className={`p-1.5 rounded-lg transition-all ${
                        tab.viewMode === m.id
                          ? 'bg-white dark:bg-[#262624] text-[#141413] dark:text-[#F4F3EF] shadow-xs'
                          : 'text-[#6B6760] hover:text-[#141413] dark:hover:text-[#F4F3EF]'
                      }`}
                      title={m.label}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] mx-0.5" />

              {/* Page Navigation + Direct Add/Delete */}
              <button
                type="button"
                disabled={tab.currentPage <= 1}
                onClick={() => setTabPage(doc.id, tab.currentPage - 1)}
                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-30"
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
                className="flex items-center gap-1.5 text-xs"
              >
                <input
                  type="text"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  placeholder={`${tab.currentPage}`}
                  className="w-10 text-center py-1 rounded-lg bg-[#F7F6F2] dark:bg-white/[0.06] border border-[#E6E3DC] dark:border-white/[0.08] focus:border-[#C85A32] outline-none font-mono font-medium"
                />
                <span className="text-[#6B6760] font-mono">/ {doc.pages.length}</span>
              </form>

              <button
                type="button"
                disabled={tab.currentPage >= doc.pages.length}
                onClick={() => setTabPage(doc.id, tab.currentPage + 1)}
                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-30"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] mx-0.5" />

              {/* Direct Quick Page Controls */}
              <button
                type="button"
                onClick={() => insertBlankPage(doc.id, tab.currentPage - 1)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#C85A32]/60"
                title="Add blank page after current page"
              >
                <Plus className="w-3.5 h-3.5 text-[#C85A32]" />
                <span className="hidden lg:inline">Blank</span>
              </button>

              <button
                type="button"
                onClick={() => importPdfInputRef.current?.click()}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#C85A32]/60"
                title="Import pages from another PDF"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[#C85A32]" />
                <span className="hidden xl:inline">Add PDF</span>
              </button>

              <button
                type="button"
                disabled={doc.pages.length <= 1 || !currentPageDesc}
                onClick={() => currentPageDesc && deletePages(doc.id, [currentPageDesc.id])}
                className="p-1.5 rounded-lg text-[#6B6760] hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-30"
                title="Delete current page"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Zoom & Fit */}
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setTabZoom(doc.id, tab.zoom - 0.15)}
                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="w-12 text-center font-mono text-[11px] text-[#6B6760] dark:text-[#9A968E]">
                {tab.fitMode === 'page' ? 'Fit' : tab.fitMode === 'width' ? 'Width' : `${Math.round(tab.zoom * 100)}%`}
              </span>
              <button
                type="button"
                onClick={() => setTabZoom(doc.id, tab.zoom + 0.15)}
                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setTabFitMode(doc.id, tab.fitMode === 'page' ? 'width' : 'page')}
                className="px-2.5 py-1 rounded-lg bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] font-medium text-[11px]"
              >
                {tab.fitMode === 'page' ? 'Fit Page' : 'Fit Width'}
              </button>
              <button
                type="button"
                onClick={() => setSearchBarOpen(!searchBarOpen)}
                className={`p-1.5 rounded-lg ${
                  searchBarOpen ? 'bg-[#C85A32]/15 text-[#C85A32]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
                title="Search in PDF (Ctrl+F)"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {/* Studio Modes & Panels */}
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setPageManagerOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06] font-medium"
                title="Page Studio (Reorder, Bulk Delete, Split, Extract)"
              >
                <Layers className="w-3.5 h-3.5 text-[#C85A32]" />
                <span className="hidden xl:inline">Organize</span>
              </button>

              <button
                type="button"
                onClick={() => setFocusMode(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06] font-medium"
                title="Teacher / Focus Mode"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden lg:inline">Focus</span>
              </button>

              <button
                type="button"
                onClick={() => setPresentationMode(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-black/[0.04] dark:hover:bg-white/[0.06] font-medium"
                title="Presentation Mode"
              >
                <Presentation className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Present</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
                  else document.exitFullscreen?.().catch(() => {});
                }}
                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                title="Fullscreen"
              >
                <Maximize className="w-3.5 h-3.5" />
              </button>

              <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] mx-0.5" />

              {(
                [
                  { id: 'notes', label: 'Notes', icon: StickyNote },
                  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
                  { id: 'versions', label: 'Version History', icon: History },
                  { id: 'properties', label: 'Ink Properties', icon: SlidersHorizontal },
                ] as const
              ).map((p) => {
                const Icon = p.icon;
                const active = rightPanelTab === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRightPanelTab(active ? 'none' : p.id)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      active
                        ? 'bg-[#C85A32]/15 text-[#C85A32]'
                        : 'text-[#6B6760] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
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
                className="ml-1 flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] font-semibold hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Row 2: Precision Annotation Tools */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1.5 border-t border-[#EAE7E0] dark:border-white/[0.06]">
            {ALL_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs shrink-0 transition-all ${
                    active
                      ? 'bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] font-medium'
                      : 'text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                  title={tool.label}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden 2xl:inline">{tool.label.split(' ')[0]}</span>
                </button>
              );
            })}

            <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] mx-1.5 shrink-0" />

            <div className="flex items-center gap-1.5 shrink-0">
              {['#C85A32', '#1D4ED8', '#059669', '#D97706', '#FACC15', '#FFFFFF', '#141413'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setToolColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    toolColor === c ? 'ring-2 ring-[#C85A32] ring-offset-1 scale-110' : 'border-black/20 dark:border-white/25'
                  }`}
                  title={`Ink ${c}`}
                />
              ))}
              <input
                type="color"
                value={toolColor}
                onChange={(e) => setToolColor(e.target.value)}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                title="Custom ink color"
              />
            </div>

            <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] mx-1.5 shrink-0" />

            <button
              type="button"
              onClick={() => undo(doc.id)}
              className="p-1.5 rounded-lg text-[#6B6760] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] shrink-0"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => redo(doc.id)}
              className="p-1.5 rounded-lg text-[#6B6760] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] shrink-0"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search Overlay */}
      {searchBarOpen && (
        <div className="absolute top-3 right-4 z-30 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.1] shadow-xl text-xs">
          <Search className="w-3.5 h-3.5 text-[#6B6760]" />
          <input
            autoFocus
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder="Search text in PDF..."
            className="bg-transparent outline-none w-44"
          />
          <button type="button" onClick={runSearch} className="px-2.5 py-1 rounded-lg bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] font-medium">
            {searching ? '...' : 'Find'}
          </button>
          {searchMatches.length > 0 && (
            <div className="flex items-center gap-1 text-[11px] text-[#6B6760]">
              <span>{searchMatches.length} pg</span>
              {searchMatches.slice(0, 4).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTabPage(doc.id, p)}
                  className="px-1.5 py-0.5 rounded bg-[#F7F6F2] dark:bg-white/[0.08] text-[#C85A32] font-mono"
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setSearchBarOpen(false)} className="text-[#6B6760]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Thumbnail Sidebar with DIRECT Add & Delete Controls */}
        {!focusMode && thumbnailSidebarOpen && (
          <aside className="w-52 bg-white dark:bg-[#151514] border-r border-[#E6E3DC] dark:border-white/[0.08] flex-col shrink-0 hidden sm:flex">
            <div className="px-3 py-2.5 border-b border-[#EAE7E0] dark:border-white/[0.06] flex items-center justify-between">
              <span className="font-mono uppercase tracking-widest text-[10px] text-[#6B6760]">
                Pages ({doc.pages.length})
              </span>
              <div className="flex gap-1">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setThumbnailSize(sz)}
                    className={`px-1.5 py-0.5 rounded uppercase font-mono text-[10px] ${
                      thumbnailSize === sz
                        ? 'bg-[#C85A32]/15 text-[#C85A32] font-semibold'
                        : 'text-[#6B6760]'
                    }`}
                  >
                    {sz[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Direct Add Page Bar inside Sidebar */}
            <div className="p-2 border-b border-[#EAE7E0] dark:border-white/[0.06] flex gap-1.5">
              <button
                type="button"
                onClick={() => insertBlankPage(doc.id, tab.currentPage - 1)}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#C85A32]/60"
              >
                <Plus className="w-3 h-3 text-[#C85A32]" />
                <span>Blank</span>
              </button>
              <button
                type="button"
                onClick={() => importPdfInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#C85A32]/60"
              >
                <FilePlus2 className="w-3 h-3 text-[#C85A32]" />
                <span>Import</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {doc.pages.map((pg, idx) => (
                <LazyThumbnail
                  key={pg.id}
                  doc={doc}
                  page={pg}
                  index={idx}
                  active={tab.currentPage === idx + 1}
                  width={thumbWidth}
                  canDelete={doc.pages.length > 1}
                  onClick={() => setTabPage(doc.id, idx + 1)}
                  onRotate={() => rotatePages(doc.id, [pg.id], 90)}
                  onDuplicate={() => duplicatePages(doc.id, [pg.id])}
                  onDelete={() => deletePages(doc.id, [pg.id])}
                />
              ))}
            </div>
          </aside>
        )}

        {/* PDF Stage */}
        <div
          ref={stageRef}
          onMouseDown={(e) => {
            if (activeTool !== 'pan' || !stageRef.current) return;
            setPanning(true);
            panOrigin.current = {
              x: e.clientX,
              y: e.clientY,
              scrollLeft: stageRef.current.scrollLeft,
              scrollTop: stageRef.current.scrollTop,
            };
          }}
          onMouseMove={(e) => {
            if (!panning || !stageRef.current) return;
            stageRef.current.scrollLeft = panOrigin.current.scrollLeft - (e.clientX - panOrigin.current.x);
            stageRef.current.scrollTop = panOrigin.current.scrollTop - (e.clientY - panOrigin.current.y);
          }}
          onMouseUp={() => setPanning(false)}
          onMouseLeave={() => setPanning(false)}
          className={`flex-1 overflow-auto p-6 flex justify-center ${
            activeTool === 'pan' ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
        >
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
            <div className="m-auto flex flex-wrap lg:flex-nowrap items-start justify-center gap-5">
              {doc.pages.slice(tab.currentPage - 1, tab.currentPage + 1).map((pg) => (
                <PdfPageCanvas
                  key={pg.id}
                  documentId={doc.id}
                  originalBlobId={doc.originalBlobId}
                  page={pg}
                  fitMode={tab.fitMode}
                  zoom={tab.zoom}
                  maxWidth={Math.floor((stageSize.width - 24) / 2)}
                  maxHeight={stageSize.height}
                  interactive={true}
                />
              ))}
            </div>
          )}

          {tab.viewMode === 'continuous' && (
            <div className="flex flex-col items-center gap-6 pb-16">
              {doc.pages.map((pg, idx) => (
                <div key={pg.id} className="flex flex-col items-center gap-2">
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
                  <span className="text-[11px] font-mono text-[#6B6760]">Page {idx + 1}</span>
                </div>
              ))}
            </div>
          )}

          {tab.viewMode === 'grid' && (
            <div className="w-full max-w-6xl grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 self-start pb-12">
              {doc.pages.map((pg, idx) => (
                <div
                  key={pg.id}
                  onClick={() => {
                    setTabPage(doc.id, idx + 1);
                    setTabViewMode(doc.id, 'single');
                  }}
                  className={`flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-[#191917] border transition-all cursor-pointer hover:shadow-md ${
                    tab.currentPage === idx + 1
                      ? 'border-[#C85A32] ring-2 ring-[#C85A32]/20'
                      : 'border-[#E6E3DC] dark:border-white/[0.08]'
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
                  <div className="mt-2 w-full flex items-center justify-between px-1">
                    <span className="text-xs font-mono text-[#6B6760]">Page {idx + 1}</span>
                    {doc.pages.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePages(doc.id, [pg.id]);
                        }}
                        className="p-1 rounded hover:bg-rose-500/15 text-[#6B6760] hover:text-rose-600"
                        title="Delete page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Side Panel */}
        {!focusMode && rightPanelTab !== 'none' && (
          <aside className="w-72 lg:w-80 bg-white dark:bg-[#151514] border-l border-[#E6E3DC] dark:border-white/[0.08] flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-[#EAE7E0] dark:border-white/[0.06] flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#6B6760]">
                {rightPanelTab === 'notes'
                  ? 'Study Notes'
                  : rightPanelTab === 'bookmarks'
                  ? 'Bookmarks'
                  : rightPanelTab === 'versions'
                  ? 'Version History'
                  : 'Ink Properties'}
              </span>
              <button
                type="button"
                onClick={() => setRightPanelTab('none')}
                className="p-1 rounded-lg text-[#6B6760]"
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
                <div className="p-5 space-y-5 text-xs">
                  <div>
                    <label className="block font-medium mb-2.5">Ink Color</label>
                    <div className="flex flex-wrap gap-2">
                      {['#C85A32', '#1D4ED8', '#059669', '#D97706', '#7C3AED', '#FACC15', '#FFFFFF', '#141413'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setToolColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-full border ${
                            toolColor === c ? 'ring-2 ring-[#C85A32] ring-offset-2' : 'border-black/20 dark:border-white/25'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium mb-1.5">Stroke Thickness ({toolStrokeWidth}px)</label>
                    <input
                      type="range"
                      min={1}
                      max={18}
                      value={toolStrokeWidth}
                      onChange={(e) => setToolStrokeWidth(Number(e.target.value))}
                      className="w-full accent-[#C85A32]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1.5">Opacity ({Math.round(toolOpacity * 100)}%)</label>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={toolOpacity}
                      onChange={(e) => setToolOpacity(Number(e.target.value))}
                      className="w-full accent-[#C85A32]"
                    />
                  </div>
                  {activeTool === 'blackout' && (
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 leading-relaxed">
                      <strong>Blackout (Visual Only):</strong> Covers content visually; underlying PDF text is not stripped.
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {focusMode && <FocusModeToolbar doc={doc} currentPage={tab.currentPage} />}
      {pageManagerOpen && <PageManagerModal doc={doc} onClose={() => setPageManagerOpen(false)} />}
      {exportModalOpen && <ExportModal doc={doc} onClose={() => setExportModalOpen(false)} />}
      {presentationMode && (
        <PresentationMode doc={doc} initialPage={tab.currentPage} onExit={() => setPresentationMode(false)} />
      )}
    </div>
  );
};
