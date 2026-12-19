export type ViewMode = 'single' | 'continuous' | 'two-page' | 'grid';
export type FitMode = 'page' | 'width' | 'custom';

export type AnnotationTool =
  | 'select'
  | 'pan'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'text'
  | 'rectangle'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'sticky'
  | 'underline'
  | 'strikethrough'
  | 'image'
  | 'blur'
  | 'whiteout'
  | 'blackout';

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface PageDescriptor {
  id: string;
  /** 'source' refers to a page in a stored blob; 'blank' is an inserted blank page */
  kind: 'source' | 'blank';
  /** ID of the DocumentBlob (defaults to document's original blob) */
  blobId?: string;
  /** 1-based page number in that source blob */
  sourcePageNumber?: number;
  /** Additional rotation in degrees (0, 90, 180, 270) */
  rotation: number;
  /** For blank pages, default A4 portrait in PDF points */
  width?: number;
  height?: number;
}

export interface PdfDocumentMeta {
  id: string;
  name: string;
  folderId: string | null;
  originalBlobId: string;
  pageCount: number;
  pages: PageDescriptor[];
  tags: string[];
  favorite: boolean;
  lastOpenedAt: number;
  lastPage: number;
  sizeBytes: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  currentVersionId: string | null;
}

export interface DocumentBlob {
  id: string;
  data: ArrayBuffer;
  createdAt: number;
}

export interface Point {
  x: number; // normalized 0..1 relative to page width
  y: number; // normalized 0..1 relative to page height
}

export interface Annotation {
  id: string;
  documentId: string;
  /** Matches PageDescriptor.id so annotations stay attached across reorder/insert/delete */
  pageId: string;
  type: Exclude<AnnotationTool, 'select' | 'pan' | 'eraser'>;
  color: string;
  strokeWidth: number;
  opacity: number;
  /** For pen/highlighter freeform */
  points?: Point[];
  /** Normalized bounding box 0..1 */
  x: number;
  y: number;
  width: number;
  height: number;
  /** For line/arrow endpoints */
  x2?: number;
  y2?: number;
  /** For text / sticky notes */
  text?: string;
  /** Normalized font size relative to page height (e.g. 0.022) so text scales proportionally with zoom */
  fontSize?: number;
  /** For image annotations (base64 data URL) */
  imageDataUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  scope: 'workspace' | 'folder' | 'document';
  folderId: string | null;
  documentId: string | null;
  sectionLabel: string;
  pageNumber?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Bookmark {
  id: string;
  documentId: string;
  pageId: string;
  pageNumber: number;
  label: string;
  createdAt: number;
}

export interface VersionSnapshot {
  id: string;
  documentId: string;
  label: string;
  auto: boolean;
  pages: PageDescriptor[];
  annotations: Annotation[];
  createdAt: number;
}

export interface OpenTab {
  documentId: string;
  currentPage: number;
  viewMode: ViewMode;
  fitMode: FitMode;
  zoom: number;
}

export interface WorkspaceBackup {
  version: 1;
  exportedAt: number;
  folders: Folder[];
  documents: PdfDocumentMeta[];
  blobs: Array<{ id: string; base64: string; createdAt: number }>;
  annotations: Annotation[];
  notes: StudyNote[];
  bookmarks: Bookmark[];
  versions: VersionSnapshot[];
}
