import { create } from 'zustand';
import { db, createId, ensureStarterFolders } from '../db/database';
import {
  deleteAnnotationFromCloud,
  deleteBookmarkFromCloud,
  deleteDocumentFromCloud,
  deleteFolderFromCloud,
  deleteNoteFromCloud,
  fullCloudSync,
  replaceDocAnnotationsInCloud,
  syncAnnotationToCloud,
  syncBookmarkToCloud,
  syncDocumentToCloud,
  syncFolderToCloud,
  syncNoteToCloud,
  syncVersionToCloud,
} from '../lib/cloudSync';
import { getPdfPageCountFromBuffer } from '../lib/pdfEngine';
import { mergePdfBuffers } from '../lib/pdfExport';
import { supabase } from '../lib/supabase';
import type {
  Annotation,
  AnnotationTool,
  Bookmark,
  FitMode,
  Folder,
  OpenTab,
  PageDescriptor,
  PdfDocumentMeta,
  StudyNote,
  VersionSnapshot,
  ViewMode,
} from '../types/nuvora';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}

interface HistoryEntry {
  pages: PageDescriptor[];
  annotations: Annotation[];
}

export type RightPanelTab = 'none' | 'notes' | 'bookmarks' | 'versions' | 'properties';

export interface AuthUser {
  id: string;
  email: string;
}

interface NuvoraState {
  initialized: boolean;
  theme: 'light' | 'dark';

  // Auth & Cloud Sync
  user: AuthUser | null;
  authModalOpen: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: number | null;

  folders: Folder[];
  documents: PdfDocumentMeta[];
  annotationsByDoc: Record<string, Annotation[]>;
  notes: StudyNote[];
  bookmarksByDoc: Record<string, Bookmark[]>;
  versionsByDoc: Record<string, VersionSnapshot[]>;

  activeView: 'landing' | 'dashboard' | 'editor';
  selectedFolderId: string | null;
  dashboardFilter: 'all' | 'recent' | 'favorites' | 'trash';
  globalSearch: string;
  openTabs: OpenTab[];
  activeTabId: string | null;

  activeTool: AnnotationTool;
  toolColor: string;
  toolStrokeWidth: number;
  toolOpacity: number;
  selectedAnnotationId: string | null;
  thumbnailSidebarOpen: boolean;
  thumbnailSize: 'sm' | 'md' | 'lg';
  rightPanelTab: RightPanelTab;

  focusMode: boolean;
  presentationMode: boolean;
  commandPaletteOpen: boolean;
  pageManagerOpen: boolean;
  exportModalOpen: boolean;
  shortcutHelpOpen: boolean;
  searchBarOpen: boolean;

  undoStack: Record<string, HistoryEntry[]>;
  redoStack: Record<string, HistoryEntry[]>;
  toasts: ToastMessage[];

  init: () => Promise<void>;
  toggleTheme: () => void;
  addToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Auth
  setAuthModalOpen: (open: boolean) => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsVerification?: boolean }>;
  signOut: () => Promise<void>;
  triggerCloudSync: (silent?: boolean) => Promise<void>;

  // Dashboard / Workspace
  setActiveView: (view: 'landing' | 'dashboard' | 'editor') => void;
  setSelectedFolderId: (id: string | null) => void;
  setDashboardFilter: (filter: 'all' | 'recent' | 'favorites' | 'trash') => void;
  setGlobalSearch: (q: string) => void;

  createFolder: (name: string, parentId: string | null, color?: string) => Promise<Folder>;
  renameFolder: (id: string, name: string) => Promise<void>;
  moveFolder: (id: string, parentId: string | null) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  restoreFolder: (id: string) => Promise<void>;
  permanentDeleteFolder: (id: string) => Promise<void>;

  importPdfFiles: (files: FileList | File[], folderId: string | null) => Promise<PdfDocumentMeta[]>;
  renameDocument: (id: string, name: string) => Promise<void>;
  moveDocument: (id: string, folderId: string | null) => Promise<void>;
  copyDocument: (id: string) => Promise<PdfDocumentMeta | null>;
  toggleFavorite: (id: string) => Promise<void>;
  updateDocumentTags: (id: string, tags: string[]) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  restoreDocument: (id: string) => Promise<void>;
  permanentDeleteDocument: (id: string) => Promise<void>;
  mergeDocuments: (docIds: string[], newName: string, folderId: string | null) => Promise<PdfDocumentMeta | null>;

  // Tabs & Viewer
  openDocument: (docId: string, page?: number) => Promise<void>;
  closeTab: (docId: string) => void;
  setActiveTab: (docId: string) => void;
  setTabPage: (docId: string, page: number) => void;
  setTabViewMode: (docId: string, mode: ViewMode) => void;
  setTabFitMode: (docId: string, fit: FitMode) => void;
  setTabZoom: (docId: string, zoom: number) => void;

  // Tools & UI
  setActiveTool: (tool: AnnotationTool) => void;
  setToolColor: (color: string) => void;
  setToolStrokeWidth: (w: number) => void;
  setToolOpacity: (o: number) => void;
  setSelectedAnnotationId: (id: string | null) => void;
  setThumbnailSidebarOpen: (open: boolean) => void;
  setThumbnailSize: (size: 'sm' | 'md' | 'lg') => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setFocusMode: (enabled: boolean) => void;
  setPresentationMode: (enabled: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setPageManagerOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setShortcutHelpOpen: (open: boolean) => void;
  setSearchBarOpen: (open: boolean) => void;

  // Annotations
  addAnnotation: (ann: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Annotation>;
  updateAnnotation: (docId: string, annId: string, patch: Partial<Annotation>, recordHistory?: boolean) => Promise<void>;
  deleteAnnotation: (docId: string, annId: string) => Promise<void>;
  duplicateAnnotation: (docId: string, annId: string) => Promise<void>;
  undo: (docId: string) => Promise<void>;
  redo: (docId: string) => Promise<void>;

  // Page Operations
  updateDocumentPages: (docId: string, newPages: PageDescriptor[], label?: string) => Promise<void>;
  rotatePages: (docId: string, pageIds: string[], deltaDegrees: number) => Promise<void>;
  duplicatePages: (docId: string, pageIds: string[]) => Promise<void>;
  deletePages: (docId: string, pageIds: string[]) => Promise<void>;
  insertBlankPage: (docId: string, afterIndex: number) => Promise<void>;
  replacePageFromFile: (docId: string, pageIndex: number, file: File) => Promise<void>;
  importPagesFromFile: (docId: string, file: File, afterIndex: number) => Promise<void>;

  // Notes & Bookmarks
  saveNote: (note: Partial<StudyNote> & { title: string; content: string; scope: StudyNote['scope'] }) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  addBookmark: (docId: string, pageId: string, pageNumber: number, label: string) => Promise<void>;
  deleteBookmark: (docId: string, bookmarkId: string) => Promise<void>;

  // Version History
  createVersionSnapshot: (docId: string, label: string, auto?: boolean) => Promise<void>;
  restoreVersionSnapshot: (docId: string, versionId: string) => Promise<void>;
  reloadFromDb: () => Promise<void>;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem('nuvora_theme_v2_v2');
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  window.localStorage.setItem('nuvora_theme_v2', theme);
}

export const useNuvoraStore = create<NuvoraState>((set, get) => {
  const runBgSync = (fn: () => Promise<unknown>) => {
    if (!get().user) return;
    set({ syncStatus: 'syncing' });
    fn()
      .then(() => set({ syncStatus: 'synced', lastSyncedAt: Date.now() }))
      .catch((err) => {
        console.warn('Cloud sync error:', err);
        set({ syncStatus: 'error' });
      });
  };

  return {
    initialized: false,
    theme: getInitialTheme(),

    user: null,
    authModalOpen: false,
    syncStatus: 'idle',
    lastSyncedAt: null,

    folders: [],
    documents: [],
    annotationsByDoc: {},
    notes: [],
    bookmarksByDoc: {},
    versionsByDoc: {},

    activeView: 'landing',
    selectedFolderId: null,
    dashboardFilter: 'all',
    globalSearch: '',
    openTabs: [],
    activeTabId: null,

    activeTool: 'select',
    toolColor: '#C85A32',
    toolStrokeWidth: 3,
    toolOpacity: 1,
    selectedAnnotationId: null,
    thumbnailSidebarOpen: true,
    thumbnailSize: 'md',
    rightPanelTab: 'none',

    focusMode: false,
    presentationMode: false,
    commandPaletteOpen: false,
    pageManagerOpen: false,
    exportModalOpen: false,
    shortcutHelpOpen: false,
    searchBarOpen: false,

    undoStack: {},
    redoStack: {},
    toasts: [],

    init: async () => {
      applyThemeClass(get().theme);
      await ensureStarterFolders();
      await get().reloadFromDb();

      // Check existing Supabase session
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          set({
            user: { id: data.session.user.id, email: data.session.user.email || '' },
          });
          get().triggerCloudSync(true);
        }

        supabase.auth.onAuthStateChange((_event, session) => {
          if (session?.user) {
            set({ user: { id: session.user.id, email: session.user.email || '' } });
          } else {
            set({ user: null, syncStatus: 'idle' });
          }
        });
      } catch (err) {
        console.warn('Supabase session check failed:', err);
      }

      try {
        const savedTabsRaw = window.localStorage.getItem('nuvora_open_tabs');
        if (savedTabsRaw) {
          const parsed = JSON.parse(savedTabsRaw) as { tabs: OpenTab[]; activeTabId: string | null };
          const validIds = new Set(get().documents.filter((d) => !d.deletedAt).map((d) => d.id));
          const validTabs = (parsed.tabs || []).filter((t) => validIds.has(t.documentId));
          if (validTabs.length > 0) {
            set({
              openTabs: validTabs,
              activeTabId: parsed.activeTabId && validIds.has(parsed.activeTabId) ? parsed.activeTabId : validTabs[0].documentId,
            });
          }
        }
      } catch {
        // Ignore
      }
      set({ initialized: true });
    },

    reloadFromDb: async () => {
      const [folders, documents, allAnnotations, notes, allBookmarks, allVersions] = await Promise.all([
        db.folders.toArray(),
        db.documents.toArray(),
        db.annotations.toArray(),
        db.notes.orderBy('updatedAt').reverse().toArray(),
        db.bookmarks.toArray(),
        db.versions.orderBy('createdAt').reverse().toArray(),
      ]);

      const annotationsByDoc: Record<string, Annotation[]> = {};
      for (const ann of allAnnotations) {
        if (!annotationsByDoc[ann.documentId]) annotationsByDoc[ann.documentId] = [];
        annotationsByDoc[ann.documentId].push(ann);
      }

      const bookmarksByDoc: Record<string, Bookmark[]> = {};
      for (const bm of allBookmarks) {
        if (!bookmarksByDoc[bm.documentId]) bookmarksByDoc[bm.documentId] = [];
        bookmarksByDoc[bm.documentId].push(bm);
      }

      const versionsByDoc: Record<string, VersionSnapshot[]> = {};
      for (const ver of allVersions) {
        if (!versionsByDoc[ver.documentId]) versionsByDoc[ver.documentId] = [];
        versionsByDoc[ver.documentId].push(ver);
      }

      set({ folders, documents, annotationsByDoc, notes, bookmarksByDoc, versionsByDoc });
    },

    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(next);
      set({ theme: next });
    },

    addToast: (text, type = 'info') => {
      const id = createId('toast');
      set((s) => ({ toasts: [...s.toasts, { id, text, type }] }));
      setTimeout(() => get().dismissToast(id), 3600);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),

    signIn: async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return error.message;
      if (data.user) {
        set({ user: { id: data.user.id, email: data.user.email || email }, authModalOpen: false });
        get().addToast('Signed in! Syncing workspace with cloud...', 'success');
        await get().triggerCloudSync(false);
      }
      return null;
    },

    signUp: async (email, password) => {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return { error: error.message };
      if (data.session && data.user) {
        set({ user: { id: data.user.id, email: data.user.email || email }, authModalOpen: false });
        get().addToast('Account created & synced with cloud!', 'success');
        await get().triggerCloudSync(false);
        return { error: null, needsVerification: false };
      }
      return { error: null, needsVerification: true };
    },

    signOut: async () => {
      await supabase.auth.signOut();
      set({ user: null, syncStatus: 'idle', authModalOpen: false });
      get().addToast('Signed out. Local workspace remains intact.');
    },

    triggerCloudSync: async (silent = false) => {
      const user = get().user;
      if (!user) return;
      set({ syncStatus: 'syncing' });
      try {
        await fullCloudSync(user.id);
        await get().reloadFromDb();
        set({ syncStatus: 'synced', lastSyncedAt: Date.now() });
        if (!silent) get().addToast('Cloud sync complete', 'success');
      } catch (err) {
        console.error('Sync failed:', err);
        set({ syncStatus: 'error' });
        if (!silent) get().addToast('Cloud sync encountered an error', 'error');
      }
    },

    setActiveView: (view) => set({ activeView: view }),
    setSelectedFolderId: (id) => set({ selectedFolderId: id, dashboardFilter: 'all' }),
    setDashboardFilter: (filter) => set({ dashboardFilter: filter, selectedFolderId: null }),
    setGlobalSearch: (q) => set({ globalSearch: q }),

    createFolder: async (name, parentId, color = '#818cf8') => {
      const now = Date.now();
      const folder: Folder = {
        id: createId('fld'),
        name: name.trim() || 'Untitled Folder',
        parentId,
        color,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.folders.add(folder);
      set((s) => ({ folders: [...s.folders, folder] }));
      runBgSync(() => syncFolderToCloud(folder));
      return folder;
    },

    renameFolder: async (id, name) => {
      const updatedAt = Date.now();
      const clean = name.trim() || 'Untitled Folder';
      await db.folders.update(id, { name: clean, updatedAt });
      const updated = await db.folders.get(id);
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, name: clean, updatedAt } : f)),
      }));
      if (updated) runBgSync(() => syncFolderToCloud(updated));
    },

    moveFolder: async (id, parentId) => {
      if (id === parentId) return;
      const updatedAt = Date.now();
      await db.folders.update(id, { parentId, updatedAt });
      const updated = await db.folders.get(id);
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, parentId, updatedAt } : f)),
      }));
      if (updated) runBgSync(() => syncFolderToCloud(updated));
    },

    deleteFolder: async (id) => {
      const deletedAt = Date.now();
      await db.folders.update(id, { deletedAt, updatedAt: deletedAt });
      const updated = await db.folders.get(id);
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, deletedAt, updatedAt: deletedAt } : f)),
        selectedFolderId: s.selectedFolderId === id ? null : s.selectedFolderId,
      }));
      if (updated) runBgSync(() => syncFolderToCloud(updated));
      get().addToast('Folder moved to Trash');
    },

    restoreFolder: async (id) => {
      const updatedAt = Date.now();
      await db.folders.update(id, { deletedAt: null, updatedAt });
      const updated = await db.folders.get(id);
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? { ...f, deletedAt: null, updatedAt } : f)),
      }));
      if (updated) runBgSync(() => syncFolderToCloud(updated));
      get().addToast('Folder restored', 'success');
    },

    permanentDeleteFolder: async (id) => {
      await db.folders.delete(id);
      set((s) => ({ folders: s.folders.filter((f) => f.id !== id) }));
      runBgSync(() => deleteFolderFromCloud(id));
    },

    importPdfFiles: async (files, folderId) => {
      const fileArray = Array.from(files).filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      const created: PdfDocumentMeta[] = [];

      for (const file of fileArray) {
        try {
          const buffer = await file.arrayBuffer();
          const pageCount = await getPdfPageCountFromBuffer(buffer);
          const now = Date.now();
          const blobId = createId('blob');
          const docId = createId('doc');

          await db.documentBlobs.add({ id: blobId, data: buffer, createdAt: now });

          const pages: PageDescriptor[] = Array.from({ length: pageCount }, (_, i) => ({
            id: createId('pg'),
            kind: 'source',
            blobId,
            sourcePageNumber: i + 1,
            rotation: 0,
          }));

          const initialVerId = createId('ver');
          const docMeta: PdfDocumentMeta = {
            id: docId,
            name: file.name.replace(/\.pdf$/i, ''),
            folderId,
            originalBlobId: blobId,
            pageCount,
            pages,
            tags: [],
            favorite: false,
            lastOpenedAt: now,
            lastPage: 1,
            sizeBytes: buffer.byteLength,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            currentVersionId: initialVerId,
          };

          const snapshot: VersionSnapshot = {
            id: initialVerId,
            documentId: docId,
            label: 'Original Import',
            auto: true,
            pages,
            annotations: [],
            createdAt: now,
          };

          await db.documents.add(docMeta);
          await db.versions.add(snapshot);

          set((s) => ({
            documents: [docMeta, ...s.documents],
            annotationsByDoc: { ...s.annotationsByDoc, [docId]: [] },
            bookmarksByDoc: { ...s.bookmarksByDoc, [docId]: [] },
            versionsByDoc: { ...s.versionsByDoc, [docId]: [snapshot] },
          }));

          runBgSync(async () => {
            await syncDocumentToCloud(docMeta, true);
            await syncVersionToCloud(snapshot);
          });

          created.push(docMeta);
        } catch (err) {
          console.error('Failed to import PDF:', file.name, err);
          get().addToast(`Could not open ${file.name}`, 'error');
        }
      }

      if (created.length > 0) {
        get().addToast(`Added ${created.length} PDF${created.length > 1 ? 's' : ''}`, 'success');
      }
      return created;
    },

    renameDocument: async (id, name) => {
      const clean = name.trim() || 'Untitled PDF';
      const updatedAt = Date.now();
      await db.documents.update(id, { name: clean, updatedAt });
      const updated = await db.documents.get(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, name: clean, updatedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
    },

    moveDocument: async (id, folderId) => {
      const updatedAt = Date.now();
      await db.documents.update(id, { folderId, updatedAt });
      const updated = await db.documents.get(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, folderId, updatedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
      get().addToast('Document moved', 'success');
    },

    copyDocument: async (id) => {
      const src = get().documents.find((d) => d.id === id);
      if (!src) return null;
      const now = Date.now();
      const newId = createId('doc');
      const pageIdMap = new Map<string, string>();
      const newPages = src.pages.map((p) => {
        const npId = createId('pg');
        pageIdMap.set(p.id, npId);
        return { ...p, id: npId };
      });
      const newDoc: PdfDocumentMeta = {
        ...src,
        id: newId,
        name: `${src.name} (Copy)`,
        pages: newPages,
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        deletedAt: null,
      };
      const srcAnns = get().annotationsByDoc[id] || [];
      const newAnns = srcAnns.map((a) => ({
        ...a,
        id: createId('ann'),
        documentId: newId,
        pageId: pageIdMap.get(a.pageId) || a.pageId,
        createdAt: now,
        updatedAt: now,
      }));

      await db.documents.add(newDoc);
      if (newAnns.length) await db.annotations.bulkAdd(newAnns);

      set((s) => ({
        documents: [newDoc, ...s.documents],
        annotationsByDoc: { ...s.annotationsByDoc, [newId]: newAnns },
      }));
      runBgSync(async () => {
        await syncDocumentToCloud(newDoc, true);
        if (newAnns.length) await replaceDocAnnotationsInCloud(newId, newAnns);
      });
      get().addToast('Document duplicated', 'success');
      return newDoc;
    },

    toggleFavorite: async (id) => {
      const doc = get().documents.find((d) => d.id === id);
      if (!doc) return;
      const favorite = !doc.favorite;
      const updatedAt = Date.now();
      await db.documents.update(id, { favorite, updatedAt });
      const updated = await db.documents.get(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, favorite, updatedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
    },

    updateDocumentTags: async (id, tags) => {
      const updatedAt = Date.now();
      await db.documents.update(id, { tags, updatedAt });
      const updated = await db.documents.get(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, tags, updatedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
    },

    deleteDocument: async (id) => {
      const deletedAt = Date.now();
      await db.documents.update(id, { deletedAt, updatedAt: deletedAt });
      const updated = await db.documents.get(id);
      get().closeTab(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, deletedAt, updatedAt: deletedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
      get().addToast('Moved to Trash');
    },

    restoreDocument: async (id) => {
      const updatedAt = Date.now();
      await db.documents.update(id, { deletedAt: null, updatedAt });
      const updated = await db.documents.get(id);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, deletedAt: null, updatedAt } : d)),
      }));
      if (updated) runBgSync(() => syncDocumentToCloud(updated));
      get().addToast('Document restored', 'success');
    },

    permanentDeleteDocument: async (id) => {
      await db.transaction('rw', [db.documents, db.annotations, db.bookmarks, db.versions], async () => {
        await db.documents.delete(id);
        await db.annotations.where('documentId').equals(id).delete();
        await db.bookmarks.where('documentId').equals(id).delete();
        await db.versions.where('documentId').equals(id).delete();
      });
      set((s) => ({ documents: s.documents.filter((d) => d.id !== id) }));
      runBgSync(() => deleteDocumentFromCloud(id));
      get().addToast('Permanently deleted');
    },

    mergeDocuments: async (docIds, newName, folderId) => {
      const buffers: ArrayBuffer[] = [];
      for (const id of docIds) {
        const doc = get().documents.find((d) => d.id === id);
        if (!doc) continue;
        const blob = await db.documentBlobs.get(doc.originalBlobId);
        if (blob) buffers.push(blob.data);
      }
      if (buffers.length < 2) {
        get().addToast('Select at least 2 locally cached PDFs to merge', 'error');
        return null;
      }
      const mergedBytes = await mergePdfBuffers(buffers);
      const mergedFile = new File([mergedBytes.buffer as ArrayBuffer], `${newName || 'Merged Document'}.pdf`, {
        type: 'application/pdf',
      });
      const [created] = await get().importPdfFiles([mergedFile], folderId);
      return created || null;
    },

    openDocument: async (docId, page) => {
      const doc = get().documents.find((d) => d.id === docId && !d.deletedAt);
      if (!doc) return;
      const now = Date.now();
      const targetPage = Math.max(1, Math.min(page || doc.lastPage || 1, doc.pages.length || 1));

      await db.documents.update(docId, { lastOpenedAt: now, lastPage: targetPage });

      set((s) => {
        const exists = s.openTabs.find((t) => t.documentId === docId);
        const nextTabs: OpenTab[] = exists
          ? s.openTabs.map((t) => (t.documentId === docId && page ? { ...t, currentPage: targetPage } : t))
          : [
              ...s.openTabs,
              {
                documentId: docId,
                currentPage: targetPage,
                viewMode: 'single',
                fitMode: 'page',
                zoom: 1,
              },
            ];

        window.localStorage.setItem('nuvora_open_tabs', JSON.stringify({ tabs: nextTabs, activeTabId: docId }));

        return {
          documents: s.documents.map((d) => (d.id === docId ? { ...d, lastOpenedAt: now, lastPage: targetPage } : d)),
          openTabs: nextTabs,
          activeTabId: docId,
          activeView: 'editor',
          selectedAnnotationId: null,
        };
      });
    },

    closeTab: (docId) => {
      set((s) => {
        const nextTabs = s.openTabs.filter((t) => t.documentId !== docId);
        let nextActive = s.activeTabId;
        if (s.activeTabId === docId) {
          nextActive = nextTabs.length > 0 ? nextTabs[nextTabs.length - 1].documentId : null;
        }
        window.localStorage.setItem('nuvora_open_tabs', JSON.stringify({ tabs: nextTabs, activeTabId: nextActive }));
        return {
          openTabs: nextTabs,
          activeTabId: nextActive,
          activeView: nextActive ? s.activeView : 'dashboard',
          focusMode: nextActive ? s.focusMode : false,
          presentationMode: nextActive ? s.presentationMode : false,
        };
      });
    },

    setActiveTab: (docId) => {
      set((s) => {
        window.localStorage.setItem('nuvora_open_tabs', JSON.stringify({ tabs: s.openTabs, activeTabId: docId }));
        return { activeTabId: docId, activeView: 'editor', selectedAnnotationId: null };
      });
    },

    setTabPage: (docId, page) => {
      const doc = get().documents.find((d) => d.id === docId);
      const max = doc?.pages.length || 1;
      const clamped = Math.max(1, Math.min(page, max));
      db.documents.update(docId, { lastPage: clamped }).catch(() => {});
      set((s) => {
        const nextTabs = s.openTabs.map((t) => (t.documentId === docId ? { ...t, currentPage: clamped } : t));
        window.localStorage.setItem('nuvora_open_tabs', JSON.stringify({ tabs: nextTabs, activeTabId: s.activeTabId }));
        return { openTabs: nextTabs };
      });
    },

    setTabViewMode: (docId, viewMode) => {
      set((s) => ({
        openTabs: s.openTabs.map((t) => (t.documentId === docId ? { ...t, viewMode } : t)),
      }));
    },

    setTabFitMode: (docId, fitMode) => {
      set((s) => ({
        openTabs: s.openTabs.map((t) => (t.documentId === docId ? { ...t, fitMode } : t)),
      }));
    },

    setTabZoom: (docId, zoom) => {
      const clamped = Math.max(0.25, Math.min(4, zoom));
      set((s) => ({
        openTabs: s.openTabs.map((t) => (t.documentId === docId ? { ...t, zoom: clamped, fitMode: 'custom' } : t)),
      }));
    },

    setActiveTool: (activeTool) => set({ activeTool }),

    setToolColor: (toolColor) => {
      set({ toolColor });
      const { activeTabId, selectedAnnotationId } = get();
      if (activeTabId && selectedAnnotationId) {
        get().updateAnnotation(activeTabId, selectedAnnotationId, { color: toolColor });
      }
    },

    setToolStrokeWidth: (toolStrokeWidth) => {
      set({ toolStrokeWidth });
      const { activeTabId, selectedAnnotationId } = get();
      if (activeTabId && selectedAnnotationId) {
        get().updateAnnotation(activeTabId, selectedAnnotationId, { strokeWidth: toolStrokeWidth });
      }
    },

    setToolOpacity: (toolOpacity) => {
      set({ toolOpacity });
      const { activeTabId, selectedAnnotationId } = get();
      if (activeTabId && selectedAnnotationId) {
        get().updateAnnotation(activeTabId, selectedAnnotationId, { opacity: toolOpacity });
      }
    },

    setSelectedAnnotationId: (selectedAnnotationId) => set({ selectedAnnotationId }),
    setThumbnailSidebarOpen: (thumbnailSidebarOpen) => set({ thumbnailSidebarOpen }),
    setThumbnailSize: (thumbnailSize) => set({ thumbnailSize }),
    setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),
    setFocusMode: (focusMode) => set({ focusMode, presentationMode: false }),
    setPresentationMode: (presentationMode) => set({ presentationMode, focusMode: false }),
    setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
    setPageManagerOpen: (pageManagerOpen) => set({ pageManagerOpen }),
    setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
    setShortcutHelpOpen: (shortcutHelpOpen) => set({ shortcutHelpOpen }),
    setSearchBarOpen: (searchBarOpen) => set({ searchBarOpen }),

    addAnnotation: async (annInput) => {
      const docId = annInput.documentId;
      const doc = get().documents.find((d) => d.id === docId);
      const prevAnns = get().annotationsByDoc[docId] || [];
      const prevPages = doc?.pages || [];

      const now = Date.now();
      const ann: Annotation = {
        ...annInput,
        id: createId('ann'),
        createdAt: now,
        updatedAt: now,
      };

      await db.annotations.add(ann);
      set((s) => ({
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: [...prevAnns, ann] },
        undoStack: {
          ...s.undoStack,
          [docId]: [...(s.undoStack[docId] || []).slice(-39), { pages: prevPages, annotations: prevAnns }],
        },
        redoStack: { ...s.redoStack, [docId]: [] },
      }));
      runBgSync(() => syncAnnotationToCloud(ann));
      return ann;
    },

    updateAnnotation: async (docId, annId, patch, recordHistory = false) => {
      const doc = get().documents.find((d) => d.id === docId);
      const prevAnns = get().annotationsByDoc[docId] || [];
      const updatedAt = Date.now();
      let updatedItem: Annotation | null = null;
      const nextAnns = prevAnns.map((a) => {
        if (a.id === annId) {
          updatedItem = { ...a, ...patch, updatedAt };
          return updatedItem;
        }
        return a;
      });

      await db.annotations.update(annId, { ...patch, updatedAt });

      set((s) => ({
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: nextAnns },
        ...(recordHistory
          ? {
              undoStack: {
                ...s.undoStack,
                [docId]: [...(s.undoStack[docId] || []).slice(-39), { pages: doc?.pages || [], annotations: prevAnns }],
              },
              redoStack: { ...s.redoStack, [docId]: [] },
            }
          : {}),
      }));
      if (updatedItem) {
        const finalAnn = updatedItem;
        runBgSync(() => syncAnnotationToCloud(finalAnn));
      }
    },

    deleteAnnotation: async (docId, annId) => {
      const doc = get().documents.find((d) => d.id === docId);
      const prevAnns = get().annotationsByDoc[docId] || [];
      const nextAnns = prevAnns.filter((a) => a.id !== annId);
      await db.annotations.delete(annId);

      set((s) => ({
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: nextAnns },
        selectedAnnotationId: s.selectedAnnotationId === annId ? null : s.selectedAnnotationId,
        undoStack: {
          ...s.undoStack,
          [docId]: [...(s.undoStack[docId] || []).slice(-39), { pages: doc?.pages || [], annotations: prevAnns }],
        },
        redoStack: { ...s.redoStack, [docId]: [] },
      }));
      runBgSync(() => deleteAnnotationFromCloud(annId));
    },

    duplicateAnnotation: async (docId, annId) => {
      const prevAnns = get().annotationsByDoc[docId] || [];
      const target = prevAnns.find((a) => a.id === annId);
      if (!target) return;
      const offset = 0.02;
      const cloned = await get().addAnnotation({
        ...target,
        x: Math.min(0.95, target.x + offset),
        y: Math.min(0.95, target.y + offset),
        x2: target.x2 !== undefined ? Math.min(0.98, target.x2 + offset) : undefined,
        y2: target.y2 !== undefined ? Math.min(0.98, target.y2 + offset) : undefined,
        points: target.points?.map((p) => ({ x: Math.min(0.98, p.x + offset), y: Math.min(0.98, p.y + offset) })),
      });
      set({ selectedAnnotationId: cloned.id });
    },

    undo: async (docId) => {
      const stack = get().undoStack[docId] || [];
      if (stack.length === 0) return;
      const prev = stack[stack.length - 1];
      const doc = get().documents.find((d) => d.id === docId);
      const currentEntry: HistoryEntry = {
        pages: doc?.pages || [],
        annotations: get().annotationsByDoc[docId] || [],
      };
      const updatedAt = Date.now();

      await db.transaction('rw', [db.documents, db.annotations], async () => {
        await db.documents.update(docId, { pages: prev.pages, pageCount: prev.pages.length, updatedAt });
        await db.annotations.where('documentId').equals(docId).delete();
        if (prev.annotations.length) await db.annotations.bulkPut(prev.annotations);
      });

      const updatedDoc = await db.documents.get(docId);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === docId ? { ...d, pages: prev.pages, pageCount: prev.pages.length, updatedAt } : d)),
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: prev.annotations },
        undoStack: { ...s.undoStack, [docId]: stack.slice(0, -1) },
        redoStack: { ...s.redoStack, [docId]: [...(s.redoStack[docId] || []), currentEntry] },
        selectedAnnotationId: null,
      }));
      runBgSync(async () => {
        if (updatedDoc) await syncDocumentToCloud(updatedDoc);
        await replaceDocAnnotationsInCloud(docId, prev.annotations);
      });
    },

    redo: async (docId) => {
      const stack = get().redoStack[docId] || [];
      if (stack.length === 0) return;
      const next = stack[stack.length - 1];
      const doc = get().documents.find((d) => d.id === docId);
      const currentEntry: HistoryEntry = {
        pages: doc?.pages || [],
        annotations: get().annotationsByDoc[docId] || [],
      };
      const updatedAt = Date.now();

      await db.transaction('rw', [db.documents, db.annotations], async () => {
        await db.documents.update(docId, { pages: next.pages, pageCount: next.pages.length, updatedAt });
        await db.annotations.where('documentId').equals(docId).delete();
        if (next.annotations.length) await db.annotations.bulkPut(next.annotations);
      });

      const updatedDoc = await db.documents.get(docId);
      set((s) => ({
        documents: s.documents.map((d) => (d.id === docId ? { ...d, pages: next.pages, pageCount: next.pages.length, updatedAt } : d)),
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: next.annotations },
        redoStack: { ...s.redoStack, [docId]: stack.slice(0, -1) },
        undoStack: { ...s.undoStack, [docId]: [...(s.undoStack[docId] || []), currentEntry] },
        selectedAnnotationId: null,
      }));
      runBgSync(async () => {
        if (updatedDoc) await syncDocumentToCloud(updatedDoc);
        await replaceDocAnnotationsInCloud(docId, next.annotations);
      });
    },

    updateDocumentPages: async (docId, newPages, label) => {
      if (newPages.length === 0) {
        get().addToast('A document must have at least one page', 'error');
        return;
      }
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const prevPages = doc.pages;
      const prevAnns = get().annotationsByDoc[docId] || [];
      const updatedAt = Date.now();

      await db.documents.update(docId, { pages: newPages, pageCount: newPages.length, updatedAt });
      const updatedDoc = await db.documents.get(docId);

      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === docId ? { ...d, pages: newPages, pageCount: newPages.length, updatedAt } : d
        ),
        openTabs: s.openTabs.map((t) =>
          t.documentId === docId ? { ...t, currentPage: Math.min(t.currentPage, newPages.length) } : t
        ),
        undoStack: {
          ...s.undoStack,
          [docId]: [...(s.undoStack[docId] || []).slice(-39), { pages: prevPages, annotations: prevAnns }],
        },
        redoStack: { ...s.redoStack, [docId]: [] },
      }));

      if (updatedDoc) runBgSync(() => syncDocumentToCloud(updatedDoc, true));
      if (label) await get().createVersionSnapshot(docId, label, true);
    },

    rotatePages: async (docId, pageIds, deltaDegrees) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const idSet = new Set(pageIds);
      const nextPages = doc.pages.map((p) =>
        idSet.has(p.id) ? { ...p, rotation: (p.rotation + deltaDegrees + 360) % 360 } : p
      );
      await get().updateDocumentPages(docId, nextPages);
    },

    duplicatePages: async (docId, pageIds) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const idSet = new Set(pageIds);
      const nextPages: PageDescriptor[] = [];
      for (const p of doc.pages) {
        nextPages.push(p);
        if (idSet.has(p.id)) nextPages.push({ ...p, id: createId('pg') });
      }
      await get().updateDocumentPages(docId, nextPages, `Duplicated ${pageIds.length} page(s)`);
      get().addToast(`Duplicated ${pageIds.length} page(s)`, 'success');
    },

    deletePages: async (docId, pageIds) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const idSet = new Set(pageIds);
      const nextPages = doc.pages.filter((p) => !idSet.has(p.id));
      if (nextPages.length === 0) {
        get().addToast('Cannot delete all pages of a PDF', 'error');
        return;
      }
      await get().updateDocumentPages(docId, nextPages, `Deleted ${pageIds.length} page(s)`);
      get().addToast(`Removed ${pageIds.length} page(s)`, 'success');
    },

    insertBlankPage: async (docId, afterIndex) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const blank: PageDescriptor = {
        id: createId('pg'),
        kind: 'blank',
        rotation: 0,
        width: 595.28,
        height: 841.89,
      };
      const nextPages = [...doc.pages];
      const insertPos = Math.max(0, Math.min(afterIndex + 1, nextPages.length));
      nextPages.splice(insertPos, 0, blank);
      await get().updateDocumentPages(docId, nextPages, 'Inserted blank page');
      get().addToast('Blank page inserted', 'success');
    },

    replacePageFromFile: async (docId, pageIndex, file) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const buffer = await file.arrayBuffer();
      const count = await getPdfPageCountFromBuffer(buffer);
      if (count < 1) return;
      const blobId = createId('blob');
      await db.documentBlobs.add({ id: blobId, data: buffer, createdAt: Date.now() });

      const nextPages = [...doc.pages];
      nextPages[pageIndex] = {
        id: createId('pg'),
        kind: 'source',
        blobId,
        sourcePageNumber: 1,
        rotation: 0,
      };
      await get().updateDocumentPages(docId, nextPages, `Replaced page ${pageIndex + 1}`);
      get().addToast(`Replaced page ${pageIndex + 1}`, 'success');
    },

    importPagesFromFile: async (docId, file, afterIndex) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const buffer = await file.arrayBuffer();
      const count = await getPdfPageCountFromBuffer(buffer);
      const blobId = createId('blob');
      await db.documentBlobs.add({ id: blobId, data: buffer, createdAt: Date.now() });

      const imported: PageDescriptor[] = Array.from({ length: count }, (_, i) => ({
        id: createId('pg'),
        kind: 'source',
        blobId,
        sourcePageNumber: i + 1,
        rotation: 0,
      }));

      const nextPages = [...doc.pages];
      const insertPos = Math.max(0, Math.min(afterIndex + 1, nextPages.length));
      nextPages.splice(insertPos, 0, ...imported);
      await get().updateDocumentPages(docId, nextPages, `Imported ${count} page(s)`);
      get().addToast(`Imported ${count} page(s)`, 'success');
    },

    saveNote: async (noteInput) => {
      const now = Date.now();
      if (noteInput.id) {
        const existing = get().notes.find((n) => n.id === noteInput.id);
        if (existing) {
          const updated: StudyNote = { ...existing, ...noteInput, updatedAt: now };
          await db.notes.put(updated);
          set((s) => ({ notes: s.notes.map((n) => (n.id === updated.id ? updated : n)) }));
          runBgSync(() => syncNoteToCloud(updated));
          return;
        }
      }
      const created: StudyNote = {
        id: createId('note'),
        title: noteInput.title || 'Untitled Note',
        content: noteInput.content || '',
        scope: noteInput.scope,
        folderId: noteInput.folderId ?? null,
        documentId: noteInput.documentId ?? null,
        sectionLabel: noteInput.sectionLabel || 'General',
        pageNumber: noteInput.pageNumber,
        createdAt: now,
        updatedAt: now,
      };
      await db.notes.add(created);
      set((s) => ({ notes: [created, ...s.notes] }));
      runBgSync(() => syncNoteToCloud(created));
    },

    deleteNote: async (id) => {
      await db.notes.delete(id);
      set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
      runBgSync(() => deleteNoteFromCloud(id));
    },

    addBookmark: async (docId, pageId, pageNumber, label) => {
      const bm: Bookmark = {
        id: createId('bm'),
        documentId: docId,
        pageId,
        pageNumber,
        label: label.trim() || `Page ${pageNumber}`,
        createdAt: Date.now(),
      };
      await db.bookmarks.add(bm);
      set((s) => ({
        bookmarksByDoc: {
          ...s.bookmarksByDoc,
          [docId]: [...(s.bookmarksByDoc[docId] || []), bm],
        },
      }));
      runBgSync(() => syncBookmarkToCloud(bm));
      get().addToast(`Bookmarked page ${pageNumber}`, 'success');
    },

    deleteBookmark: async (docId, bookmarkId) => {
      await db.bookmarks.delete(bookmarkId);
      set((s) => ({
        bookmarksByDoc: {
          ...s.bookmarksByDoc,
          [docId]: (s.bookmarksByDoc[docId] || []).filter((b) => b.id !== bookmarkId),
        },
      }));
      runBgSync(() => deleteBookmarkFromCloud(bookmarkId));
    },

    createVersionSnapshot: async (docId, label, auto = false) => {
      const doc = get().documents.find((d) => d.id === docId);
      if (!doc) return;
      const now = Date.now();
      const verId = createId('ver');
      const snapshot: VersionSnapshot = {
        id: verId,
        documentId: docId,
        label: label.trim() || (auto ? 'Auto Snapshot' : 'Manual Snapshot'),
        auto,
        pages: JSON.parse(JSON.stringify(doc.pages)),
        annotations: JSON.parse(JSON.stringify(get().annotationsByDoc[docId] || [])),
        createdAt: now,
      };
      await db.transaction('rw', [db.versions, db.documents], async () => {
        await db.versions.add(snapshot);
        await db.documents.update(docId, { currentVersionId: verId, updatedAt: now });
      });
      set((s) => ({
        documents: s.documents.map((d) => (d.id === docId ? { ...d, currentVersionId: verId } : d)),
        versionsByDoc: {
          ...s.versionsByDoc,
          [docId]: [snapshot, ...(s.versionsByDoc[docId] || [])],
        },
      }));
      runBgSync(() => syncVersionToCloud(snapshot));
      if (!auto) get().addToast(`Saved snapshot "${snapshot.label}"`, 'success');
    },

    restoreVersionSnapshot: async (docId, versionId) => {
      const versions = get().versionsByDoc[docId] || [];
      const target = versions.find((v) => v.id === versionId);
      if (!target) return;

      await get().createVersionSnapshot(docId, 'Before Restore (Auto)', true);

      const restoredPages: PageDescriptor[] = JSON.parse(JSON.stringify(target.pages));
      const restoredAnns: Annotation[] = JSON.parse(JSON.stringify(target.annotations));
      const now = Date.now();

      await db.transaction('rw', [db.documents, db.annotations], async () => {
        await db.documents.update(docId, {
          pages: restoredPages,
          pageCount: restoredPages.length,
          currentVersionId: versionId,
          updatedAt: now,
        });
        await db.annotations.where('documentId').equals(docId).delete();
        if (restoredAnns.length) await db.annotations.bulkPut(restoredAnns);
      });

      const updatedDoc = await db.documents.get(docId);
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === docId
            ? { ...d, pages: restoredPages, pageCount: restoredPages.length, currentVersionId: versionId, updatedAt: now }
            : d
        ),
        annotationsByDoc: { ...s.annotationsByDoc, [docId]: restoredAnns },
        openTabs: s.openTabs.map((t) =>
          t.documentId === docId ? { ...t, currentPage: Math.min(t.currentPage, restoredPages.length) } : t
        ),
        selectedAnnotationId: null,
      }));
      runBgSync(async () => {
        if (updatedDoc) await syncDocumentToCloud(updatedDoc);
        await replaceDocAnnotationsInCloud(docId, restoredAnns);
      });
      get().addToast(`Restored "${target.label}"`, 'success');
    },
  };
});
