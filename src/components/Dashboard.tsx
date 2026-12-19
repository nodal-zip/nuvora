import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Combine,
  Copy,
  Download,
  Edit3,
  FilePlus2,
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
  X,
} from 'lucide-react';
import { exportWorkspaceBackup, importWorkspaceBackup } from '../db/database';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { Folder, PdfDocumentMeta, WorkspaceBackup } from '../types/nuvora';
import { PdfPageCanvas } from './PdfPageCanvas';

const FOLDER_COLORS = ['#C85A32', '#2F6F4E', '#2B5B84', '#8B5E3C', '#6B5B95', '#5A5A55'];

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
      const tags = dialogInput.split(',').map((t) => t.trim()).filter(Boolean);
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
                ? 'bg-[#141413]/[0.07] dark:bg-white/[0.09] text-[#141413] dark:text-[#F4F3EF]'
                : 'text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpandedFolders((s) => ({ ...s, [folder.id]: !s[folder.id] }));
              }}
              className="p-0.5 text-[#6B6760] dark:text-[#9A968E]"
            >
              {hasSub ? (
                isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <span className="inline-block w-3.5" />
              )}
            </button>
            <FolderIcon className="w-4 h-4 shrink-0" style={{ color: folder.color }} strokeWidth={1.6} />
            <span className="truncate flex-1">{folder.name}</span>
            <span className="text-[10px] font-mono opacity-60">{docCount}</span>
            <div className="hidden group-hover:flex items-center gap-0.5">
              <button
                type="button"
                title="Add subfolder"
                onClick={(e) => {
                  e.stopPropagation();
                  openDialog({ kind: 'new-folder', parentId: folder.id });
                }}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Rename"
                onClick={(e) => {
                  e.stopPropagation();
                  openDialog({ kind: 'rename-folder', folder });
                }}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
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
                className="p-1 rounded hover:bg-rose-500/10 hover:text-rose-600"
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
      className="flex-1 flex min-h-0 nuvora-paper-bg"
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
      <aside className="w-64 bg-white/85 dark:bg-[#151514]/90 border-r border-[#E6E3DC] dark:border-white/[0.08] flex-col shrink-0 hidden md:flex">
        <div className="p-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            <span>Import PDFs</span>
          </button>
        </div>

        <nav className="px-3 space-y-0.5">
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
                    ? 'bg-[#141413]/[0.07] dark:bg-white/[0.09] text-[#141413] dark:text-[#F4F3EF] font-semibold'
                    : 'text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.6} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6 px-4 flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#6B6760] dark:text-[#9A968E]">
            Subjects
          </span>
          <button
            type="button"
            onClick={() => openDialog({ kind: 'new-folder', parentId: null })}
            className="p-1 rounded-lg text-[#6B6760] hover:text-[#141413] dark:hover:text-[#F4F3EF] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            title="New Subject / Folder"
          >
            <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">{renderFolderTree(null)}</div>

        <div className="p-3.5 border-t border-[#E6E3DC] dark:border-white/[0.08] space-y-2.5">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] text-left hover:border-[#C85A32]/50 transition-colors"
            >
              <Cloud className="w-4 h-4 text-[#C85A32] shrink-0" strokeWidth={1.6} />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold">Enable Cloud Sync</div>
                <div className="text-[10px] text-[#6B6760] dark:text-[#9A968E] truncate">Sign in with Supabase</div>
              </div>
            </button>
          )}
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleBackupDownload}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#141413]/30 dark:hover:border-white/20"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Backup</span>
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#141413]/30 dark:hover:border-white/20"
            >
              <HardDriveUpload className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Restore</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E6E3DC] dark:border-white/[0.07] bg-white/60 dark:bg-[#151514]/60 backdrop-blur-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif-editorial text-3xl text-[#141413] dark:text-[#F4F3EF] leading-none">
              {currentFolderName}
            </h1>
            <p className="text-xs text-[#6B6760] dark:text-[#9A968E] mt-1.5">
              {filteredDocs.length} document{filteredDocs.length === 1 ? '' : 's'} •{' '}
              {user ? 'Synced with Supabase' : 'Local-first storage'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B6760] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.6} />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search PDFs or #tags..."
                className="pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.1] focus:border-[#C85A32] outline-none w-52 sm:w-64"
              />
            </div>

            {selectedDocIds.length >= 2 && dashboardFilter !== 'trash' && (
              <button
                type="button"
                onClick={() => openDialog({ kind: 'merge-docs', docIds: selectedDocIds })}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#C85A32] text-white hover:opacity-90"
              >
                <Combine className="w-3.5 h-3.5" />
                <span>Merge ({selectedDocIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="md:hidden flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Add PDF</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isDraggingFile && (
            <div className="mb-6 p-10 rounded-2xl border-2 border-dashed border-[#C85A32] bg-[#C85A32]/5 text-center text-sm font-medium text-[#C85A32]">
              Drop PDF files here to add them to {currentFolderName}
            </div>
          )}

          {dashboardFilter === 'trash' && trashedFolders.length > 0 && (
            <div className="mb-8">
              <h2 className="text-[11px] font-mono uppercase tracking-widest text-[#6B6760] mb-3">Trashed Folders</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {trashedFolders.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.08]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FolderIcon className="w-4 h-4 shrink-0" style={{ color: f.color }} />
                      <span className="text-sm font-medium truncate">{f.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => restoreFolder(f.id)}
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-500/10"
                        title="Restore"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteFolder(f.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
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
              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.1] flex items-center justify-center mb-5 shadow-xs">
                <FilePlus2 className="w-6 h-6 text-[#C85A32]" strokeWidth={1.5} />
              </div>
              <h3 className="font-serif-editorial text-2xl">
                {dashboardFilter === 'trash' ? 'Trash is empty' : 'Your study desk is ready'}
              </h3>
              <p className="text-xs text-[#6B6760] dark:text-[#9A968E] mt-2 mb-6 leading-relaxed">
                {dashboardFilter === 'trash'
                  ? 'Deleted documents can be restored anytime from here.'
                  : 'Drag & drop lecture notes, textbooks, or worksheets. Everything is stored locally and auto-backed up when signed in.'}
              </p>
              {dashboardFilter !== 'trash' && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] text-xs font-semibold hover:opacity-90"
                >
                  <Upload className="w-4 h-4" strokeWidth={1.75} />
                  <span>Import PDF</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredDocs.map((doc: PdfDocumentMeta, idx) => {
                const folderName = folders.find((f) => f.id === doc.folderId)?.name;
                const isSelected = selectedDocIds.includes(doc.id);
                const firstPage = doc.pages[0];
                return (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                    className={`group rounded-2xl bg-white dark:bg-[#191917] border transition-all overflow-hidden flex flex-col ${
                      isSelected
                        ? 'border-[#C85A32] ring-2 ring-[#C85A32]/20'
                        : 'border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#141413]/25 dark:hover:border-white/[0.18] hover:shadow-lg hover:shadow-black/[0.04]'
                    }`}
                  >
                    <div
                      onClick={() => dashboardFilter !== 'trash' && openDocument(doc.id)}
                      className="relative h-44 bg-[#F1EFEA] dark:bg-[#111110] border-b border-[#EAE7E0] dark:border-white/[0.06] flex items-center justify-center overflow-hidden cursor-pointer"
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
                            maxHeight={154}
                            interactive={false}
                            showAnnotations={false}
                          />
                        </div>
                      ) : (
                        <FileText className="w-10 h-10 text-[#6B6760]/40" />
                      )}

                      {dashboardFilter !== 'trash' && (
                        <>
                          <div className="absolute top-2.5 left-2.5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectDoc(doc.id)}
                              className="w-4 h-4 rounded border-zinc-400 accent-[#C85A32]"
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
                                ? 'bg-amber-500/20 text-amber-500'
                                : 'bg-black/35 text-white opacity-0 group-hover:opacity-100 hover:text-amber-300'
                            }`}
                            title="Toggle favorite"
                          >
                            <Star className="w-3.5 h-3.5" fill={doc.favorite ? 'currentColor' : 'none'} />
                          </button>
                        </>
                      )}

                      <span className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-md bg-[#141413]/75 backdrop-blur-md text-[10px] font-mono text-[#FAF9F6]">
                        {doc.pages.length}p
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <button
                          type="button"
                          disabled={dashboardFilter === 'trash'}
                          onClick={() => openDocument(doc.id)}
                          className="text-left w-full"
                        >
                          <h3 className="text-sm font-semibold line-clamp-2 group-hover:text-[#C85A32] transition-colors leading-snug">
                            {doc.name}
                          </h3>
                        </button>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B6760] dark:text-[#9A968E]">
                          <span className="font-mono">{formatBytes(doc.sizeBytes)}</span>
                          {folderName && (
                            <>
                              <span>•</span>
                              <span className="truncate max-w-[120px] font-medium text-[#C85A32]">{folderName}</span>
                            </>
                          )}
                        </div>

                        {doc.tags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {doc.tags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-[#F7F6F2] dark:bg-white/[0.06] text-[10px] text-[#6B6760] dark:text-[#9A968E]"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#EAE7E0] dark:border-white/[0.06] flex items-center justify-between gap-1">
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
                              className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EF] hover:text-[#C85A32] transition-colors"
                            >
                              Open →
                            </button>
                            <div className="flex items-center gap-0.5 text-[#6B6760] dark:text-[#9A968E]">
                              <button
                                type="button"
                                title="Tags"
                                onClick={() => openDialog({ kind: 'tags-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                              >
                                <Tag className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                title="Move to folder"
                                onClick={() => openDialog({ kind: 'move-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                              >
                                <FolderInput className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                title="Rename"
                                onClick={() => openDialog({ kind: 'rename-doc', doc })}
                                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                              >
                                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                title="Duplicate"
                                onClick={() => copyDocument(doc.id)}
                                className="p-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                              >
                                <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                              <button
                                type="button"
                                title="Move to Trash"
                                onClick={() => deleteDocument(doc.id)}
                                className="p-1.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* In-App Dialog Modal */}
      {dialog && (
        <div
          className="fixed inset-0 z-50 bg-black/45 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDialog(null)}
        >
          <form
            onSubmit={handleDialogSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.1] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EAE7E0] dark:border-white/[0.08] flex items-center justify-between">
              <h3 className="text-sm font-semibold">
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
              <button type="button" onClick={() => setDialog(null)} className="text-[#6B6760]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {dialog.kind === 'move-doc' ? (
                <select
                  value={dialogFolderPick}
                  onChange={(e) => setDialogFolderPick(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.1] outline-none"
                >
                  <option value="">Workspace Root</option>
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
                  placeholder={dialog.kind === 'tags-doc' ? 'physics, chapter-5, revision' : 'Enter name...'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.1] focus:border-[#C85A32] outline-none"
                />
              )}

              {dialog.kind === 'new-folder' && (
                <div className="flex items-center gap-2.5">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDialogColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        dialogColor === c ? 'ring-2 ring-[#141413] dark:ring-white ring-offset-2 scale-110' : ''
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#F7F6F2] dark:bg-white/[0.03] border-t border-[#EAE7E0] dark:border-white/[0.08] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#6B6760]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110]"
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
