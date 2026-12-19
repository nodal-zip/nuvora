import Dexie, { type Table } from 'dexie';
import type {
  Annotation,
  Bookmark,
  DocumentBlob,
  Folder,
  PdfDocumentMeta,
  StudyNote,
  VersionSnapshot,
  WorkspaceBackup,
} from '../types/nuvora';

export class NuvoraDatabase extends Dexie {
  folders!: Table<Folder, string>;
  documents!: Table<PdfDocumentMeta, string>;
  documentBlobs!: Table<DocumentBlob, string>;
  annotations!: Table<Annotation, string>;
  notes!: Table<StudyNote, string>;
  bookmarks!: Table<Bookmark, string>;
  versions!: Table<VersionSnapshot, string>;

  constructor() {
    super('NuvoraStudyWorkspaceDB');
    this.version(1).stores({
      folders: 'id, parentId, deletedAt, updatedAt',
      documents: 'id, folderId, favorite, deletedAt, lastOpenedAt, updatedAt',
      documentBlobs: 'id, createdAt',
      annotations: 'id, documentId, pageId, updatedAt',
      notes: 'id, scope, folderId, documentId, updatedAt',
      bookmarks: 'id, documentId, pageId, createdAt',
      versions: 'id, documentId, createdAt',
    });
  }
}

export const db = new NuvoraDatabase();

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function ensureStarterFolders(): Promise<void> {
  const count = await db.folders.count();
  if (count > 0) return;
  const now = Date.now();
  const starters: Folder[] = [
    { id: createId('fld'), name: 'Physics', parentId: null, color: '#0ea5e9', createdAt: now, updatedAt: now, deletedAt: null },
    { id: createId('fld'), name: 'Chemistry', parentId: null, color: '#10b981', createdAt: now + 1, updatedAt: now + 1, deletedAt: null },
    { id: createId('fld'), name: 'Biology', parentId: null, color: '#f59e0b', createdAt: now + 2, updatedAt: now + 2, deletedAt: null },
  ];
  await db.folders.bulkAdd(starters);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function exportWorkspaceBackup(): Promise<WorkspaceBackup> {
  const [folders, documents, rawBlobs, annotations, notes, bookmarks, versions] = await Promise.all([
    db.folders.toArray(),
    db.documents.toArray(),
    db.documentBlobs.toArray(),
    db.annotations.toArray(),
    db.notes.toArray(),
    db.bookmarks.toArray(),
    db.versions.toArray(),
  ]);

  const blobs = rawBlobs.map((b) => ({
    id: b.id,
    base64: arrayBufferToBase64(b.data),
    createdAt: b.createdAt,
  }));

  return {
    version: 1,
    exportedAt: Date.now(),
    folders,
    documents,
    blobs,
    annotations,
    notes,
    bookmarks,
    versions,
  };
}

export async function importWorkspaceBackup(backup: WorkspaceBackup): Promise<void> {
  if (!backup || backup.version !== 1) {
    throw new Error('Unsupported backup file format.');
  }
  await db.transaction(
    'rw',
    [db.folders, db.documents, db.documentBlobs, db.annotations, db.notes, db.bookmarks, db.versions],
    async () => {
      if (backup.folders?.length) await db.folders.bulkPut(backup.folders);
      if (backup.documents?.length) await db.documents.bulkPut(backup.documents);
      if (backup.blobs?.length) {
        const decoded: DocumentBlob[] = backup.blobs.map((b) => ({
          id: b.id,
          data: base64ToArrayBuffer(b.base64),
          createdAt: b.createdAt,
        }));
        await db.documentBlobs.bulkPut(decoded);
      }
      if (backup.annotations?.length) await db.annotations.bulkPut(backup.annotations);
      if (backup.notes?.length) await db.notes.bulkPut(backup.notes);
      if (backup.bookmarks?.length) await db.bookmarks.bulkPut(backup.bookmarks);
      if (backup.versions?.length) await db.versions.bulkPut(backup.versions);
    }
  );
}
