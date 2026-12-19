import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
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
  Star,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { exportWorkspaceBackup, importWorkspaceBackup } from '../db/database';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { Folder, PdfDocumentMeta, WorkspaceBackup } from '../types/nuvora';

const FOLDER_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const Dashboard: React.FC = () => {
  const folders = useNuvoraStore((s) => s.folders);
  const documents = useNuvoraStore((s) => s.documents);
  const selectedFolderId = useNuvoraStore((s) => s.selectedFolderId);
  const dashboardFilter = useNuvoraStore((s) => s.dashboardFilter);
  const globalSearch = useNuvoraStore((s) => s.globalSearch);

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

  const handleCreateFolder = async (parentId: string | null) => {
    const name = window.prompt(parentId ? 'New subfolder name:' : 'New subject / folder name:');
    if (!name?.trim()) return;
    const color = FOLDER_COLORS[Math.floor(Math.random() * FOLDER_COLORS.length)];
    await createFolder(name, parentId, color);
    if (parentId) setExpandedFolders((e) => ({ ...e, [parentId]: true }));
  };

  const handleMergeSelected = async () => {
    if (selectedDocIds.length < 2) return;
    const name = window.prompt('Name for merged PDF:', 'Merged Study Notes');
    if (!name) return;
    await mergeDocuments(selectedDocIds, name, selectedFolderId);
    setSelectedDocIds([]);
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
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            onClick={() => setSelectedFolderId(folder.id)}
            className={`group flex items-center gap-1.5 pr-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              isSelected
                ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedFolders((s) => ({ ...s, [folder.id]: !s[folder.id] }));
              }}
              className="p-0.5 text-slate-400 hover:text-slate-600"
            >
              {hasSub ? (
                isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <span className="inline-block w-3.5" />
              )}
            </button>
            <FolderIcon className="w-3.5 h-3.5 shrink-0" style={{ color: folder.color }} />
            <span className="truncate flex-1">{folder.name}</span>
            <span className="text-[10px] text-slate-400">{docCount}</span>
            <div className="hidden group-hover:flex items-center gap-0.5">
              <button
                type="button"
                title="Add subfolder"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreateFolder(folder.id);
                }}
                className="p-0.5 hover:text-sky-600"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Rename folder"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = window.prompt('Rename folder:', folder.name);
                  if (next?.trim()) renameFolder(folder.id, next);
                }}
                className="p-0.5 hover:text-sky-600"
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
                className="p-0.5 hover:text-rose-500"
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
    if (dashboardFilter === 'recent') return 'Recent PDFs';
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
      className="flex-1 flex min-h-0 bg-slate-50 dark:bg-slate-950"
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
          if (e.target.files?.length) {
            await importPdfFiles(e.target.files, selectedFolderId);
          }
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

      {/* Left Sidebar: Workspace Navigation & Nested Folders */}
      <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 hidden md:flex">
        <div className="p-3 space-y-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold transition-colors shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>Import PDFs</span>
          </button>
        </div>

        <nav className="px-2 space-y-0.5">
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
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 px-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subjects & Folders</span>
          <button
            type="button"
            onClick={() => handleCreateFolder(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="New Subject / Folder"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">{renderFolderTree(null)}</div>

        {/* Local-first Backup & Restore Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-[10px] text-slate-400">Stored locally on this device (IndexedDB)</div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleBackupDownload}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <HardDriveUpload className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Action Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              {currentFolderName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filteredDocs.length} PDF{filteredDocs.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search PDFs or tags..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-sky-400 outline-none w-48 sm:w-64"
              />
            </div>

            {selectedDocIds.length >= 2 && dashboardFilter !== 'trash' && (
              <button
                type="button"
                onClick={handleMergeSelected}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
              >
                <Combine className="w-3.5 h-3.5" />
                <span>Merge ({selectedDocIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Add PDF</span>
            </button>
          </div>
        </div>

        {/* Document Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {isDraggingFile && (
            <div className="mb-4 p-8 rounded-2xl border-2 border-dashed border-sky-400 bg-sky-50/70 dark:bg-sky-950/30 text-center text-sm font-medium text-sky-700 dark:text-sky-300">
              Drop PDF files here to add them to {currentFolderName}
            </div>
          )}

          {dashboardFilter === 'trash' && trashedFolders.length > 0 && (
            <div className="mb-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Trashed Folders</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trashedFolders.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderIcon className="w-4 h-4 shrink-0" style={{ color: f.color }} />
                      <span className="text-sm font-medium truncate">{f.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => restoreFolder(f.id)}
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                        title="Restore folder"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteFolder(f.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredDocs.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                <FileText className="w-7 h-7 text-slate-400" />
              </div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {dashboardFilter === 'trash' ? 'Trash is empty' : 'No PDFs here yet'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                {dashboardFilter === 'trash'
                  ? 'Deleted documents and folders can be restored from here.'
                  : 'Drop your lecture notes, textbooks, or worksheets here. Everything stays private and offline on your device.'}
              </p>
              {dashboardFilter !== 'trash' && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import PDF</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredDocs.map((doc: PdfDocumentMeta) => {
                const folderName = folders.find((f) => f.id === doc.folderId)?.name;
                const isSelected = selectedDocIds.includes(doc.id);
                return (
                  <div
                    key={doc.id}
                    className={`group rounded-2xl bg-white dark:bg-slate-900 border transition-all p-4 flex flex-col justify-between ${
                      isSelected
                        ? 'border-sky-500 ring-2 ring-sky-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          {dashboardFilter !== 'trash' && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectDoc(doc.id)}
                              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                              title="Select for merge"
                            />
                          )}
                          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/10 flex items-center justify-center text-sky-600 dark:text-sky-400">
                            <FileText className="w-5 h-5" />
                          </div>
                        </div>

                        {dashboardFilter !== 'trash' && (
                          <button
                            type="button"
                            onClick={() => toggleFavorite(doc.id)}
                            className={`p-1 rounded-lg transition-colors ${
                              doc.favorite
                                ? 'text-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                            }`}
                            title="Toggle favorite"
                          >
                            <Star className="w-4 h-4" fill={doc.favorite ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={dashboardFilter === 'trash'}
                        onClick={() => openDocument(doc.id)}
                        className="text-left w-full"
                      >
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                          {doc.name}
                        </h3>
                      </button>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{doc.pages.length} pages</span>
                        <span>•</span>
                        <span>{formatBytes(doc.sizeBytes)}</span>
                        {folderName && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[100px] text-sky-600 dark:text-sky-400">{folderName}</span>
                          </>
                        )}
                      </div>

                      {doc.tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {doc.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1">
                      {dashboardFilter === 'trash' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => restoreDocument(doc.id)}
                            className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => permanentDeleteDocument(doc.id)}
                            className="flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openDocument(doc.id)}
                            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Open
                          </button>
                          <div className="flex items-center gap-0.5 text-slate-400">
                            <button
                              type="button"
                              title="Edit tags"
                              onClick={() => {
                                const input = window.prompt('Comma-separated tags:', doc.tags.join(', '));
                                if (input !== null) {
                                  const tags = input
                                    .split(',')
                                    .map((t) => t.trim())
                                    .filter(Boolean);
                                  updateDocumentTags(doc.id, tags);
                                }
                              }}
                              className="p-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Tag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move to folder"
                              onClick={() => {
                                const list = activeFolders.map((f, i) => `${i + 1}. ${f.name}`).join('\n');
                                const pick = window.prompt(`Move to folder (0 for Root):\n${list}`);
                                if (pick === null) return;
                                const idx = parseInt(pick, 10);
                                if (idx === 0) moveDocument(doc.id, null);
                                else if (idx > 0 && idx <= activeFolders.length) {
                                  moveDocument(doc.id, activeFolders[idx - 1].id);
                                }
                              }}
                              className="p-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Rename"
                              onClick={() => {
                                const next = window.prompt('Rename PDF:', doc.name);
                                if (next?.trim()) renameDocument(doc.id, next);
                              }}
                              className="p-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() => copyDocument(doc.id)}
                              className="p-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move to Trash"
                              onClick={() => deleteDocument(doc.id)}
                              className="p-1 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
