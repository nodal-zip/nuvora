import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Combine,
  Copy,
  Download,
  Edit3,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  HardDriveUpload,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportWorkspaceBackup, importWorkspaceBackup } from '../db/database';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { Folder, PdfDocumentMeta, WorkspaceBackup } from '../types/nuvora';
import { PdfPageCanvas } from './PdfPageCanvas';

const FOLDER_COLORS = ['#818cf8', '#38bdf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type DialogState =
  | null
  | { kind: 'new-folder'; parentId: string | null }
  | { kind: 'rename-folder'; folder: Folder }
  | { kind: 'rename-doc'; doc: PdfDocumentMeta }
  | { kind: 'tags-doc'; doc: PdfDocumentMeta }
  | { kind: 'move-doc'; doc: PdfDocumentMeta }
  | { kind: 'merge-docs'; docIds: string[] };

export const Dashboard: React.FC = () => {
  const folders = useNuvoraStore((s) => s.folders);
  const documents = useNuvoraStore((s) => s.documents);
  const selectedFolderId = useNuvoraStore((s) => s.selectedFolderId);
  const dashboardFilter = useNuvoraStore((s) => s.dashboardFilter);
  const globalSearch = useNuvoraStore((s) => s.globalSearch);
  const user = useNuvoraStore((s) => s.user);
  const setAuthModalOpen = useNuvoraStore((s) => s.setAuthModalOpen);

  const setSelectedFolderId = useNuvoraStore((s) => s.setSelectedFolderId);
  const setDashboardFilter = useNuvoraStore((s) => s.setDashboardFilter);
  const setGlobalSearch = useNuvoraStore((s) => s.setGlobalSearch);
  const createFolder = useNuvoraStore((s) => s.createFolder);
  const renameFolder = useNuvoraStore((s) => s.renameFolder);
  const deleteFolder = useNuvoraStore((s) => s.deleteFolder);
  const restoreFolder = useNuvoraStore((s) => s.restoreFolder);
  const permanentDeleteFolder = useNuvoraStore((s) => s.permanentDeleteFolder);

  const importPdfFiles = useNuvoraStore((s) => s.importPdfFiles);
  const openDocument = useNuvoraStore((s) => s.openDocument);
  const renameDocument = useNuvoraStore((s) => s.renameDocument);
  const moveDocument = useNuvoraStore((s) => s.moveDocument);
  const copyDocument = useNuvoraStore((s) => s.copyDocument);
  const toggleFavorite = useNuvoraStore((s) => s.toggleFavorite);
  const updateDocumentTags = useNuvoraStore((s) => s.updateDocumentTags);
  const deleteDocument = useNuvoraStore((s) => s.deleteDocument);
  const restoreDocument = useNuvoraStore((s) => s.restoreDocument);
  const permanentDeleteDocument = useNuvoraStore((s) => s.permanentDeleteDocument);
  const mergeDocuments = useNuvoraStore((s) => s.mergeDocuments);
  const reloadFromDb = useNuvoraStore((s) => s.reloadFromDb);
  const addToast = useNuvoraStore((s) => s.addToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogInput, setDialogInput] = useState('');
  const [dialogColor, setDialogColor] = useState(FOLDER_COLORS[0]);
  const [dialogFolderPick, setDialogFolderPick] = useState<string>('');

  const activeFolders = useMemo(() => folders.filter((f) => !f.deletedAt), [folders]);
  const trashedFolders = useMemo(() => folders.filter((f) => Boolean(f.deletedAt)), [folders]);

  const filteredDocs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    let list = documents.filter((d) => (dashboardFilter === 'trash' ? Boolean(d.deletedAt) : !d.deletedAt));

    if (dashboardFilter === 'favorites') {
      list = list.filter((d) => d.favorite);
    } else if (dashboardFilter === 'recent') {
      list = [...list].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 16);
    } else if (dashboardFilter === 'all' && selectedFolderId) {
      list = list.filter((d) => d.folderId === selectedFolderId);
    }

    if (q) {
      list = list.filter(
        (d) => d.name.toLowerCase().includes(q) || d.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (dashboardFilter !== 'recent') {
      list = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return list;
  }, [documents, dashboardFilter, selectedFolderId, globalSearch]);

  const openDialog = (next: DialogState) => {
    setDialog(next);
    if (!next) return;
    if (next.kind === 'new-folder') {
      setDialogInput('');
      setDialogColor(FOLDER_COLORS[Math.floor(Math.random() * FOLDER_COLORS.length)]);
    } else if (next.kind === 'rename-folder') {
      setDialogInput(next.folder.name);
    } else if (next.kind === 'rename-doc') {
      setDialogInput(next.doc.name);
    } else if (next.kind === 'tags-doc') {
      setDialogInput(next.doc.tags.join(', '));
    } else if (next.kind === 'move-doc') {
      setDialogFolderPick(next.doc.folderId || '');
    } else if (next.kind === 'merge-docs') {
      setDialogInput('Merged Study Notes');
    }
  };

  const handleDialogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog) return;
    if (dialog.kind === 'new-folder') {
      if (!dialogInput.trim()) return;
      await createFolder(dialogInput, dialog.parentId, dialogColor);
      if (dialog.parentId) setExpandedFolders((s) => ({ ...s, [dialog.parentId!]: true }));
    } else if (dialog.kind === 'rename-folder') {
      if (dialogInput.trim()) await renameFolder(dialog.folder.id, dialogInput);
    } else if (dialog.kind === 'rename-doc') {
      if (dialogInput.trim()) await renameDocument(dialog.doc.id, dialogInput);
    } else if (dialog.kind === 'tags-doc') {
      const tags = dialogInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await updateDocumentTags(dialog.doc.id, tags);
    } else if (dialog.kind === 'move-doc') {
      await moveDocument(dialog.doc.id, dialogFolderPick || null);
    } else if (dialog.kind === 'merge-docs') {
      await mergeDocuments(dialog.docIds, dialogInput.trim() || 'Merged PDF', selectedFolderId);
      setSelectedDocIds([]);
    }
    setDialog(null);
  };

  const handleBackupDownload = async () => {
    try {
      const backup = await exportWorkspaceBackup();
      const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nuvora-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      addToast('Workspace backup exported', 'success');
    } catch {
      addToast('Backup export failed', 'error');
    }
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackup;
      await importWorkspaceBackup(parsed);
      await reloadFromDb();
      addToast('Workspace restored from backup', 'success');
    } catch {
      addToast('Invalid backup file', 'error');
    }
    e.target.value = '';
  };

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = activeFolders.filter((f) => f.parentId === parentId);
    return children.map((folder: Folder) => {
      const hasSub = activeFolders.some((f) => f.parentId === folder.id);
      const isExpanded = Boolean(expandedFolders[folder.id]);
      const isSelected = dashboardFilter === 'all' && selectedFolderId === folder.id;
      const docCount = documents.filter((d) => !d.deletedAt && d.folderId === folder.id).length;

      return (
        <div key={folder.id}>
          <div
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            onClick={() => setSelectedFolderId(folder.id)}
            className={`group flex items-center gap-2 pr-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              isSelected
                ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-200 ring-1 ring-indigo-500/20'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedFolders((s) => ({ ...s, [folder.id]: !s[folder.id] }));
              }}
              className="p-0.5 text-zinc-400 hover:text-zinc-200"
            >
              {hasSub ? (
                isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <span className="inline-block w-3.5" />
              )}
            </button>
            <FolderIcon className="w-4 h-4 shrink-0" style={{ color: folder.color }} strokeWidth={1.75} />
            <span className="truncate flex-1">{folder.name}</span>
            <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">{docCount}</span>
            <div className="hidden group-hover:flex items-center gap-0.5">
              <button
                type="button"
                title="Add subfolder"
                onClick={(e) => {
                  e.stopPropagation();
                  openDialog({ kind: 'new-folder', parentId: folder.id });
                }}
                className="p-1 rounded hover:bg-white/10 hover:text-indigo-400"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Rename folder"
                onClick={(e) => {
                  e.stopPropagation();
                  openDialog({ kind: 'rename-folder', folder });
                }}
                className="p-1 rounded hover:bg-white/10 hover:text-indigo-400"
              >
                <Edit3 className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Move to Trash"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteFolder(folder.id);
                }}
                className="p-1 rounded hover:bg-white/10 hover:text-rose-400"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          {isExpanded && renderFolderTree(folder.id, depth + 1)}
        </div>
      );
    });
  };

  const currentFolderName = useMemo(() => {
    if (dashboardFilter === 'recent') return 'Recent Study Files';
    if (dashboardFilter === 'favorites') return 'Favorites';
    if (dashboardFilter === 'trash') return 'Trash';
    if (!selectedFolderId) return 'My Workspace';
    return folders.find((f) => f.id === selectedFolderId)?.name || 'Folder';
  }, [dashboardFilter, selectedFolderId, folders]);

  const toggleSelectDoc = (id: string) => {
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div
      className="flex-1 flex min-h-0 bg-[#fafaf9] dark:bg-[#09090b] nuvora-ambient"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) {
          const added = await importPdfFiles(e.dataTransfer.files, selectedFolderId);
          if (added.length === 1) openDocument(added[0].id);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={async (e) => {
          if (e.target.files?.length) await importPdfFiles(e.target.files, selectedFolderId);
          e.target.value = '';
        }}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleBackupRestore}
      />

      {/* Left Sidebar */}
      <aside className="w-64 bg-white/80 dark:bg-[#0d0d10]/90 border-r border-zinc-200 dark:border-white/[0.07] flex-col shrink-0 hidden md:flex">
        <div className="p-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all shadow-lg shadow-indigo-500/20"
          >
            <Upload className="w-4 h-4" strokeWidth={2} />
            <span>Import PDFs</span>
          </button>
        </div>

        <nav className="px-3 space-y-1">
          {[
            { id: 'all' as const, label: 'All Documents', icon: FileText },
            { id: 'recent' as const, label: 'Recent', icon: Clock },
            { id: 'favorites' as const, label: 'Favorites', icon: Star },
            { id: 'trash' as const, label: 'Trash', icon: Trash2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = dashboardFilter === item.id && !selectedFolderId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDashboardFilter(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white/[0.08] dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6 px-4 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
            Subjects
          </span>
          <button
            type="button"
            onClick={() => openDialog({ kind: 'new-folder', parentId: null })}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            title="New Subject / Folder"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">{renderFolderTree(null)}</div>

        {/* Cloud & Local Storage Footer */}
        <div className="p-3.5 border-t border-zinc-200 dark:border-white/[0.07] space-y-2.5">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-left hover:bg-indigo-500/15 transition-colors"
            >
              <Cloud className="w-4 h-4 text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-indigo-300">Enable Cloud Backup</div>
                <div className="text-[10px] text-zinc-400 truncate">Sync PDFs via Supabase</div>
              </div>
            </button>
          )}
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleBackupDownload}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.07] text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/[0.15]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.07] text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/[0.15]"
            >
              <HardDriveUpload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header Bar */}
        <div className="px-6 py-5 border-b border-zinc-200/80 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight font-display">
              {currentFolderName}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {filteredDocs.length} document{filteredDocs.length === 1 ? '' : 's'} •{' '}
              {user ? 'Cloud synced with Supabase' : 'Local-first IndexedDB storage'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search PDFs or #tags..."
                className="pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] focus:border-indigo-500 outline-none w-52 sm:w-64 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
              />
            </div>

            {selectedDocIds.length >= 2 && dashboardFilter !== 'trash' && (
              <button
                type="button"
                onClick={() => openDialog({ kind: 'merge-docs', docIds: selectedDocIds })}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
              >
                <Combine className="w-3.5 h-3.5" />
                <span>Merge ({selectedDocIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="md:hidden flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Add PDF</span>
            </button>
          </div>
        </div>

        {/* Document Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {isDraggingFile && (
            <div className="mb-6 p-10 rounded-2xl border-2 border-dashed border-indigo-500/70 bg-indigo-500/10 text-center text-sm font-medium text-indigo-300">
              Drop PDF files anywhere here to add them to {currentFolderName}
            </div>
          )}

          {dashboardFilter === 'trash' && trashedFolders.length > 0 && (
            <div className="mb-8">
              <h2 className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500 mb-3">Trashed Folders</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trashedFolders.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/[0.08]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FolderIcon className="w-4 h-4 shrink-0" style={{ color: f.color }} />
                      <span className="text-sm font-medium truncate">{f.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => restoreFolder(f.id)}
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                        title="Restore"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteFolder(f.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredDocs.length === 0 ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/15 to-sky-500/10 border border-indigo-500/20 flex items-center justify-center mb-5 shadow-inner">
                <Sparkles className="w-7 h-7 text-indigo-400" strokeWidth={1.6} />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 font-display">
                {dashboardFilter === 'trash' ? 'Trash is empty' : 'Your study desk is ready'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 mb-6 leading-relaxed">
                {dashboardFilter === 'trash'
                  ? 'Deleted PDFs and folders can be restored anytime from here.'
                  : 'Drag & drop lecture notes, coaching PDFs, or textbooks. Annotate, organize by subject, and sync securely to your Supabase account.'}
              </p>
              {dashboardFilter !== 'trash' && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-500/20 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import Your First PDF</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredDocs.map((doc: PdfDocumentMeta) => {
                const folderName = folders.find((f) => f.id === doc.folderId)?.name;
                const isSelected = selectedDocIds.includes(doc.id);
                const firstPage = doc.pages[0];
                return (
                  <div
                    key={doc.id}
                    className={`group rounded-2xl bg-white dark:bg-[#111114] border transition-all overflow-hidden flex flex-col ${
                      isSelected
                        ? 'border-indigo-500 ring-2 ring-indigo-500/25'
                        : 'border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] hover:shadow-xl hover:shadow-black/20'
                    }`}
                  >
                    {/* Live Cover Preview Area */}
                    <div
                      onClick={() => dashboardFilter !== 'trash' && openDocument(doc.id)}
                      className="relative h-40 bg-zinc-100 dark:bg-[#09090c] border-b border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-center overflow-hidden cursor-pointer"
                    >
                      {firstPage ? (
                        <div className="pointer-events-none transform group-hover:scale-[1.03] transition-transform duration-300">
                          <PdfPageCanvas
                            documentId={doc.id}
                            originalBlobId={doc.originalBlobId}
                            page={firstPage}
                            fitMode="page"
                            zoom={1}
                            maxWidth={220}
                            maxHeight={142}
                            interactive={false}
                            showAnnotations={false}
                          />
                        </div>
                      ) : (
                        <FileText className="w-10 h-10 text-zinc-600" />
                      )}

                      {dashboardFilter !== 'trash' && (
                        <>
                          <div
                            className="absolute top-2.5 left-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectDoc(doc.id)}
                              className="w-4 h-4 rounded border-zinc-500 bg-black/40 text-indigo-500 focus:ring-indigo-500"
                              title="Select to merge"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(doc.id);
                            }}
                            className={`absolute top-2.5 right-2.5 p-1.5 rounded-lg backdrop-blur-md transition-colors ${
                              doc.favorite
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-black/40 text-zinc-300 opacity-0 group-hover:opacity-100 hover:text-amber-400'
                            }`}
                            title="Toggle favorite"
                          >
                            <Star className="w-3.5 h-3.5" fill={doc.favorite ? 'currentColor' : 'none'} />
                          </button>
                        </>
                      )}

                      <span className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md text-[10px] font-mono text-zinc-200">
                        {doc.pages.length}p
                      </span>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <button
                          type="button"
                          disabled={dashboardFilter === 'trash'}
                          onClick={() => openDocument(doc.id)}
                          className="text-left w-full"
                        >
                          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2 group-hover:text-indigo-400 transition-colors leading-snug">
                            {doc.name}
                          </h3>
                        </button>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono">{formatBytes(doc.sizeBytes)}</span>
                          {folderName && (
                            <>
                              <span>•</span>
                              <span className="truncate max-w-[120px] text-indigo-500 dark:text-indigo-400 font-medium">
                                {folderName}
                              </span>
                            </>
                          )}
                        </div>

                        {doc.tags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {doc.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] text-[10px] text-zinc-600 dark:text-zinc-300"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between gap-1">
                        {dashboardFilter === 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => restoreDocument(doc.id)}
                              className="flex items-center gap-1 text-xs font-medium text-emerald-400 hover:underline"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => permanentDeleteDocument(doc.id)}
                              className="flex items-center gap-1 text-xs font-medium text-rose-400 hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openDocument(doc.id)}
                              className="text-xs font-semibold text-indigo-500 dark:text-indigo-400 hover:text-indigo-300"
                            >
                              Open →
                            </button>
                            <div className="flex items-center gap-0.5 text-zinc-400">
                              <button
                                type="button"
                                title="Tags"
                                onClick={() => openDialog({ kind: 'tags-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-200"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Move to folder"
                                onClick={() => openDialog({ kind: 'move-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-200"
                              >
                                <FolderInput className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Rename"
                                onClick={() => openDialog({ kind: 'rename-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-200"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Duplicate"
                                onClick={() => copyDocument(doc.id)}
                                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-200"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Move to Trash"
                                onClick={() => deleteDocument(doc.id)}
                                className="p-1.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Clean In-App Dialog Modal (Replaces browser window.prompt) */}
      {dialog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDialog(null)}
        >
          <form
            onSubmit={handleDialogSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/[0.1] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-white/[0.07] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {dialog.kind === 'new-folder'
                  ? 'New Subject / Folder'
                  : dialog.kind === 'rename-folder'
                  ? 'Rename Folder'
                  : dialog.kind === 'rename-doc'
                  ? 'Rename PDF'
                  : dialog.kind === 'tags-doc'
                  ? 'Edit Tags'
                  : dialog.kind === 'move-doc'
                  ? 'Move Document'
                  : 'Merge Selected PDFs'}
              </h3>
              <button type="button" onClick={() => setDialog(null)} className="text-zinc-400 hover:text-zinc-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {dialog.kind === 'move-doc' ? (
                <select
                  value={dialogFolderPick}
                  onChange={(e) => setDialogFolderPick(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] outline-none text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Workspace Root (No Folder)</option>
                  {activeFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  autoFocus
                  type="text"
                  value={dialogInput}
                  onChange={(e) => setDialogInput(e.target.value)}
                  placeholder={
                    dialog.kind === 'tags-doc' ? 'physics, chapter-5, revision' : 'Enter name...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] focus:border-indigo-500 outline-none text-zinc-900 dark:text-zinc-100"
                />
              )}

              {dialog.kind === 'new-folder' && (
                <div className="flex items-center gap-2">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDialogColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        dialogColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111114] scale-110' : ''
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-zinc-50 dark:bg-white/[0.02] border-t border-zinc-200 dark:border-white/[0.07] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
