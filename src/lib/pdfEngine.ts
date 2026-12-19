import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import { db } from '../db/database';
import { downloadPdfBlobFromCloud, getActiveUserId } from './cloudSync';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

const documentCache = new Map<string, Promise<PDFDocumentProxy>>();
const activeRenderTasks = new WeakMap<HTMLCanvasElement, RenderTask>();

export async function getPdfDocumentByBlobId(blobId: string): Promise<PDFDocumentProxy> {
  const cached = documentCache.get(blobId);
  if (cached) return cached;

  const loader = (async () => {
    let record = await db.documentBlobs.get(blobId);
    if (!record) {
      // Attempt on-demand restore from Supabase Storage if signed in
      const userId = await getActiveUserId();
      if (userId) {
        const downloaded = await downloadPdfBlobFromCloud(userId, blobId);
        if (downloaded) {
          record = { id: blobId, data: downloaded, createdAt: Date.now() };
        }
      }
    }
    if (!record) {
      throw new Error('PDF binary not found locally or in cloud storage.');
    }

    const dataCopy = new Uint8Array(record.data.slice(0));
    const loadingTask = pdfjsLib.getDocument({
      data: dataCopy,
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      // @ts-expect-error pdfjs-dist v4 runtime supports wasmUrl for OpenJPEG/ICC decoders
      wasmUrl: '/pdfjs/wasm/',
      useSystemFonts: false,
      isEvalSupported: false,
    });
    return await loadingTask.promise;
  })();

  documentCache.set(blobId, loader);
  loader.catch(() => {
    documentCache.delete(blobId);
  });
  return loader;
}

export async function getPdfPageCountFromBuffer(buffer: ArrayBuffer): Promise<number> {
  const dataCopy = new Uint8Array(buffer.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data: dataCopy,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    // @ts-expect-error pdfjs-dist v4 runtime supports wasmUrl for OpenJPEG/ICC decoders
    wasmUrl: '/pdfjs/wasm/',
    isEvalSupported: false,
  });
  const doc = await loadingTask.promise;
  const count = doc.numPages;
  await doc.destroy();
  return count;
}

export function evictPdfCache(blobId: string): void {
  const cached = documentCache.get(blobId);
  if (cached) {
    documentCache.delete(blobId);
    cached.then((doc) => doc.destroy()).catch(() => {});
  }
}

export interface RenderPageOptions {
  canvas: HTMLCanvasElement;
  page: PDFPageProxy;
  scale: number;
  rotation?: number;
}

export async function renderPdfPageToCanvas({
  canvas,
  page,
  scale,
  rotation = 0,
}: RenderPageOptions): Promise<{ width: number; height: number }> {
  const existingTask = activeRenderTasks.get(canvas);
  if (existingTask) {
    try {
      existingTask.cancel();
      await existingTask.promise;
    } catch {
      // Expected cancellation
    }
  }

  const effectiveRotation = ((page.rotate || 0) + rotation) % 360;
  const viewport = page.getViewport({ scale, rotation: effectiveRotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 3);

  const backingWidth = Math.max(1, Math.floor(viewport.width * dpr));
  const backingHeight = Math.max(1, Math.floor(viewport.height * dpr));

  canvas.width = backingWidth;
  canvas.height = backingHeight;
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Unable to acquire 2D canvas context');

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, backingWidth, backingHeight);

  const renderTask = page.render({
    canvasContext: ctx,
    viewport,
    transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
    background: 'rgb(255,255,255)',
  });

  activeRenderTasks.set(canvas, renderTask);

  try {
    await renderTask.promise;
  } catch (err: unknown) {
    const name = (err as { name?: string })?.name;
    if (name !== 'RenderingCancelledException') throw err;
  } finally {
    if (activeRenderTasks.get(canvas) === renderTask) {
      activeRenderTasks.delete(canvas);
    }
  }

  return { width: viewport.width, height: viewport.height };
}

export async function searchPdfText(blobId: string, pageNumber: number, query: string): Promise<boolean> {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  try {
    const doc = await getPdfDocumentByBlobId(blobId);
    const page = await doc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const combined = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .toLowerCase();
    return combined.includes(q);
  } catch {
    return false;
  }
}
