import { db } from '../db/database';
import { PDF_BUCKET, supabase } from './supabase';
import type {
  Annotation,
  Bookmark,
  Folder,
  PdfDocumentMeta,
  StudyNote,
  VersionSnapshot,
} from '../types/nuvora';

export async function getActiveUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

export async function uploadPdfBlobToCloud(userId: string, blobId: string, data: ArrayBuffer): Promise<string | null> {
  const path = `${userId}/${blobId}.pdf`;
  const { error } = await supabase.storage.from(PDF_BUCKET).upload(path, new Blob([data], { type: 'application/pdf' }), {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) {
    console.warn('Supabase storage upload failed:', error.message);
    return null;
  }
  return path;
}

export async function downloadPdfBlobFromCloud(userId: string, blobId: string): Promise<ArrayBuffer | null> {
  const path = `${userId}/${blobId}.pdf`;
  const { data, error } = await supabase.storage.from(PDF_BUCKET).download(path);
  if (error || !data) {
    console.warn('Supabase storage download failed:', error?.message);
    return null;
  }
  const buffer = await data.arrayBuffer();
  await db.documentBlobs.put({ id: blobId, data: buffer, createdAt: Date.now() });
  return buffer;
}

export async function syncFolderToCloud(folder: Folder): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_folders').upsert({
    id: folder.id,
    user_id: userId,
    name: folder.name,
    parent_id: folder.parentId,
    color: folder.color,
    created_at: folder.createdAt,
    updated_at: folder.updatedAt,
    deleted_at: folder.deletedAt,
  });
}

export async function deleteFolderFromCloud(id: string): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_folders').delete().eq('id', id).eq('user_id', userId);
}

export async function syncDocumentToCloud(doc: PdfDocumentMeta, uploadBlobIfPresent = false): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;

  let storagePath = `${userId}/${doc.originalBlobId}.pdf`;
  if (uploadBlobIfPresent) {
    const blob = await db.documentBlobs.get(doc.originalBlobId);
    if (blob) {
      const uploaded = await uploadPdfBlobToCloud(userId, doc.originalBlobId, blob.data);
      if (uploaded) storagePath = uploaded;
    }
    const extraBlobIds = new Set(
      doc.pages.map((p) => p.blobId).filter((b): b is string => Boolean(b && b !== doc.originalBlobId))
    );
    for (const extraId of extraBlobIds) {
      const extraBlob = await db.documentBlobs.get(extraId);
      if (extraBlob) await uploadPdfBlobToCloud(userId, extraId, extraBlob.data);
    }
  }

  await supabase.from('nuvora_documents').upsert({
    id: doc.id,
    user_id: userId,
    name: doc.name,
    folder_id: doc.folderId,
    original_blob_id: doc.originalBlobId,
    storage_path: storagePath,
    page_count: doc.pageCount,
    pages: doc.pages,
    tags: doc.tags,
    favorite: doc.favorite,
    last_opened_at: doc.lastOpenedAt,
    last_page: doc.lastPage,
    size_bytes: doc.sizeBytes,
    created_at: doc.createdAt,
    updated_at: doc.updatedAt,
    deleted_at: doc.deletedAt,
    current_version_id: doc.currentVersionId,
  });
}

export async function deleteDocumentFromCloud(docId: string): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await Promise.all([
    supabase.from('nuvora_documents').delete().eq('id', docId).eq('user_id', userId),
    supabase.from('nuvora_annotations').delete().eq('document_id', docId).eq('user_id', userId),
    supabase.from('nuvora_bookmarks').delete().eq('document_id', docId).eq('user_id', userId),
    supabase.from('nuvora_versions').delete().eq('document_id', docId).eq('user_id', userId),
  ]);
}

export async function syncAnnotationToCloud(ann: Annotation): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_annotations').upsert({
    id: ann.id,
    user_id: userId,
    document_id: ann.documentId,
    page_id: ann.pageId,
    payload: ann,
    created_at: ann.createdAt,
    updated_at: ann.updatedAt,
  });
}

export async function deleteAnnotationFromCloud(annId: string): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_annotations').delete().eq('id', annId).eq('user_id', userId);
}

export async function replaceDocAnnotationsInCloud(docId: string, anns: Annotation[]): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_annotations').delete().eq('document_id', docId).eq('user_id', userId);
  if (anns.length > 0) {
    await supabase.from('nuvora_annotations').upsert(
      anns.map((a) => ({
        id: a.id,
        user_id: userId,
        document_id: a.documentId,
        page_id: a.pageId,
        payload: a,
        created_at: a.createdAt,
        updated_at: a.updatedAt,
      }))
    );
  }
}

export async function syncNoteToCloud(note: StudyNote): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_notes').upsert({
    id: note.id,
    user_id: userId,
    title: note.title,
    content: note.content,
    scope: note.scope,
    folder_id: note.folderId,
    document_id: note.documentId,
    section_label: note.sectionLabel,
    page_number: note.pageNumber ?? null,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  });
}

export async function deleteNoteFromCloud(id: string): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_notes').delete().eq('id', id).eq('user_id', userId);
}

export async function syncBookmarkToCloud(bm: Bookmark): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_bookmarks').upsert({
    id: bm.id,
    user_id: userId,
    document_id: bm.documentId,
    page_id: bm.pageId,
    page_number: bm.pageNumber,
    label: bm.label,
    created_at: bm.createdAt,
  });
}

export async function deleteBookmarkFromCloud(id: string): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_bookmarks').delete().eq('id', id).eq('user_id', userId);
}

export async function syncVersionToCloud(ver: VersionSnapshot): Promise<void> {
  const userId = await getActiveUserId();
  if (!userId) return;
  await supabase.from('nuvora_versions').upsert({
    id: ver.id,
    user_id: userId,
    document_id: ver.documentId,
    label: ver.label,
    auto: ver.auto,
    pages: ver.pages,
    annotations: ver.annotations,
    created_at: ver.createdAt,
  });
}

export async function fullCloudSync(userId: string): Promise<{ pulled: number; pushed: number }> {
  const [rFolders, rDocs, rAnns, rNotes, rBms, rVers] = await Promise.all([
    supabase.from('nuvora_folders').select('*').eq('user_id', userId),
    supabase.from('nuvora_documents').select('*').eq('user_id', userId),
    supabase.from('nuvora_annotations').select('*').eq('user_id', userId),
    supabase.from('nuvora_notes').select('*').eq('user_id', userId),
    supabase.from('nuvora_bookmarks').select('*').eq('user_id', userId),
    supabase.from('nuvora_versions').select('*').eq('user_id', userId),
  ]);

  let pulled = 0;
  let pushed = 0;

  const localFolders = await db.folders.toArray();
  const localFolderMap = new Map(localFolders.map((f) => [f.id, f]));
  const remoteFolderIds = new Set<string>();
  for (const rf of rFolders.data || []) {
    remoteFolderIds.add(rf.id);
    const mapped: Folder = {
      id: rf.id,
      name: rf.name,
      parentId: rf.parent_id,
      color: rf.color,
      createdAt: Number(rf.created_at),
      updatedAt: Number(rf.updated_at),
      deletedAt: rf.deleted_at ? Number(rf.deleted_at) : null,
    };
    const existing = localFolderMap.get(rf.id);
    if (!existing || mapped.updatedAt > existing.updatedAt) {
      await db.folders.put(mapped);
      pulled++;
    }
  }
  for (const lf of localFolders) {
    if (!remoteFolderIds.has(lf.id)) {
      await syncFolderToCloud(lf);
      pushed++;
    }
  }

  const localDocs = await db.documents.toArray();
  const localDocMap = new Map(localDocs.map((d) => [d.id, d]));
  const remoteDocIds = new Set<string>();
  for (const rd of rDocs.data || []) {
    remoteDocIds.add(rd.id);
    const mapped: PdfDocumentMeta = {
      id: rd.id,
      name: rd.name,
      folderId: rd.folder_id,
      originalBlobId: rd.original_blob_id,
      pageCount: rd.page_count,
      pages: rd.pages || [],
      tags: rd.tags || [],
      favorite: Boolean(rd.favorite),
      lastOpenedAt: Number(rd.last_opened_at),
      lastPage: rd.last_page || 1,
      sizeBytes: Number(rd.size_bytes || 0),
      createdAt: Number(rd.created_at),
      updatedAt: Number(rd.updated_at),
      deletedAt: rd.deleted_at ? Number(rd.deleted_at) : null,
      currentVersionId: rd.current_version_id || null,
    };
    const existing = localDocMap.get(rd.id);
    if (!existing || mapped.updatedAt > existing.updatedAt) {
      await db.documents.put(mapped);
      pulled++;
    }
  }
  for (const ld of localDocs) {
    if (!remoteDocIds.has(ld.id)) {
      await syncDocumentToCloud(ld, true);
      pushed++;
    }
  }

  const localAnns = await db.annotations.toArray();
  const localAnnMap = new Map(localAnns.map((a) => [a.id, a]));
  const remoteAnnIds = new Set<string>();
  for (const ra of rAnns.data || []) {
    remoteAnnIds.add(ra.id);
    const ann = ra.payload as Annotation;
    const existing = localAnnMap.get(ra.id);
    if (!existing || ann.updatedAt > existing.updatedAt) {
      await db.annotations.put(ann);
      pulled++;
    }
  }
  for (const la of localAnns) {
    if (!remoteAnnIds.has(la.id)) {
      await syncAnnotationToCloud(la);
      pushed++;
    }
  }

  const localNotes = await db.notes.toArray();
  const localNoteMap = new Map(localNotes.map((n) => [n.id, n]));
  const remoteNoteIds = new Set<string>();
  for (const rn of rNotes.data || []) {
    remoteNoteIds.add(rn.id);
    const mapped: StudyNote = {
      id: rn.id,
      title: rn.title,
      content: rn.content,
      scope: rn.scope,
      folderId: rn.folder_id,
      documentId: rn.document_id,
      sectionLabel: rn.section_label,
      pageNumber: rn.page_number ?? undefined,
      createdAt: Number(rn.created_at),
      updatedAt: Number(rn.updated_at),
    };
    const existing = localNoteMap.get(rn.id);
    if (!existing || mapped.updatedAt > existing.updatedAt) {
      await db.notes.put(mapped);
      pulled++;
    }
  }
  for (const ln of localNotes) {
    if (!remoteNoteIds.has(ln.id)) {
      await syncNoteToCloud(ln);
      pushed++;
    }
  }

  const localBms = await db.bookmarks.toArray();
  const remoteBmIds = new Set<string>();
  for (const rb of rBms.data || []) {
    remoteBmIds.add(rb.id);
    await db.bookmarks.put({
      id: rb.id,
      documentId: rb.document_id,
      pageId: rb.page_id,
      pageNumber: rb.page_number,
      label: rb.label,
      createdAt: Number(rb.created_at),
    });
    pulled++;
  }
  for (const lb of localBms) {
    if (!remoteBmIds.has(lb.id)) {
      await syncBookmarkToCloud(lb);
      pushed++;
    }
  }

  const localVers = await db.versions.toArray();
  const remoteVerIds = new Set<string>();
  for (const rv of rVers.data || []) {
    remoteVerIds.add(rv.id);
    await db.versions.put({
      id: rv.id,
      documentId: rv.document_id,
      label: rv.label,
      auto: Boolean(rv.auto),
      pages: rv.pages || [],
      annotations: rv.annotations || [],
      createdAt: Number(rv.created_at),
    });
    pulled++;
  }
  for (const lv of localVers) {
    if (!remoteVerIds.has(lv.id)) {
      await syncVersionToCloud(lv);
      pushed++;
    }
  }

  return { pulled, pushed };
}
