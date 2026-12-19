import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { db } from '../db/database';
import type { Annotation, PageDescriptor, PdfDocumentMeta } from '../types/nuvora';

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '000000', 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; isPng: boolean } {
  const [header, base64] = dataUrl.split(',');
  const isPng = header.includes('image/png');
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, isPng };
}

export function parsePageRange(input: string, maxPages: number): number[] {
  const result = new Set<number>();
  const parts = input.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Math.max(1, parseInt(startStr, 10));
      const end = Math.min(maxPages, parseInt(endStr, 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) result.add(i);
      }
    } else {
      const num = parseInt(part, 10);
      if (!isNaN(num) && num >= 1 && num <= maxPages) {
        result.add(num);
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export interface ExportPdfOptions {
  docMeta: PdfDocumentMeta;
  annotations: Annotation[];
  flattenAnnotations: boolean;
  /** Optional 1-based page indices in docMeta.pages to export */
  selectedPageIndices?: number[];
}

export async function buildExportedPdfBytes({
  docMeta,
  annotations,
  flattenAnnotations,
  selectedPageIndices,
}: ExportPdfOptions): Promise<Uint8Array> {
  const outPdf = await PDFDocument.create();
  const helvetica = await outPdf.embedFont(StandardFonts.Helvetica);

  const sourcePdfCache = new Map<string, PDFDocument>();
  async function loadSource(blobId: string): Promise<PDFDocument> {
    const existing = sourcePdfCache.get(blobId);
    if (existing) return existing;
    const blob = await db.documentBlobs.get(blobId);
    if (!blob) throw new Error(`Missing PDF data (${blobId})`);
    const loaded = await PDFDocument.load(blob.data.slice(0), { ignoreEncryption: false });
    sourcePdfCache.set(blobId, loaded);
    return loaded;
  }

  const targetPages: PageDescriptor[] =
    selectedPageIndices && selectedPageIndices.length > 0
      ? selectedPageIndices
          .map((idx) => docMeta.pages[idx - 1])
          .filter((p): p is PageDescriptor => Boolean(p))
      : docMeta.pages;

  for (const desc of targetPages) {
    let page;
    if (desc.kind === 'blank') {
      page = outPdf.addPage([desc.width || 595.28, desc.height || 841.89]);
      if (desc.rotation) {
        page.setRotation(degrees(desc.rotation));
      }
    } else {
      const blobId = desc.blobId || docMeta.originalBlobId;
      const srcPdf = await loadSource(blobId);
      const srcIndex = Math.max(0, (desc.sourcePageNumber || 1) - 1);
      const [copied] = await outPdf.copyPages(srcPdf, [srcIndex]);
      page = outPdf.addPage(copied);
      if (desc.rotation) {
        const currentRot = page.getRotation().angle || 0;
        page.setRotation(degrees((currentRot + desc.rotation) % 360));
      }
    }

    if (flattenAnnotations) {
      const pageAnns = annotations.filter((a) => a.pageId === desc.id);
      const { width: pw, height: ph } = page.getSize();

      for (const ann of pageAnns) {
        const col = hexToRgb(ann.color || '#0ea5e9');
        const opacity = typeof ann.opacity === 'number' ? ann.opacity : 1;

        if ((ann.type === 'pen' || ann.type === 'highlighter') && ann.points && ann.points.length > 1) {
          const thickness = Math.max(1, (ann.strokeWidth || 3) * (pw / 800));
          for (let i = 1; i < ann.points.length; i++) {
            const p0 = ann.points[i - 1];
            const p1 = ann.points[i];
            page.drawLine({
              start: { x: p0.x * pw, y: (1 - p0.y) * ph },
              end: { x: p1.x * pw, y: (1 - p1.y) * ph },
              thickness,
              color: col,
              opacity: ann.type === 'highlighter' ? Math.min(opacity, 0.35) : opacity,
            });
          }
        } else if (ann.type === 'rectangle') {
          page.drawRectangle({
            x: ann.x * pw,
            y: (1 - ann.y - ann.height) * ph,
            width: ann.width * pw,
            height: ann.height * ph,
            borderColor: col,
            borderWidth: Math.max(1, (ann.strokeWidth || 2) * (pw / 800)),
            opacity,
          });
        } else if (ann.type === 'circle') {
          const rx = (ann.width * pw) / 2;
          const ry = (ann.height * ph) / 2;
          page.drawEllipse({
            x: ann.x * pw + rx,
            y: (1 - ann.y) * ph - ry,
            xScale: Math.max(1, rx),
            yScale: Math.max(1, ry),
            borderColor: col,
            borderWidth: Math.max(1, (ann.strokeWidth || 2) * (pw / 800)),
            opacity,
          });
        } else if (ann.type === 'line' || ann.type === 'arrow') {
          const x1 = ann.x * pw;
          const y1 = (1 - ann.y) * ph;
          const x2 = (ann.x2 ?? ann.x + ann.width) * pw;
          const y2 = (1 - (ann.y2 ?? ann.y + ann.height)) * ph;
          const thickness = Math.max(1, (ann.strokeWidth || 2) * (pw / 800));
          page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color: col, opacity });
          if (ann.type === 'arrow') {
            const angle = Math.atan2(y2 - y1, x2 - x1);
            const headLen = Math.max(8, thickness * 4);
            page.drawLine({
              start: { x: x2, y: y2 },
              end: { x: x2 - headLen * Math.cos(angle - Math.PI / 6), y: y2 - headLen * Math.sin(angle - Math.PI / 6) },
              thickness,
              color: col,
              opacity,
            });
            page.drawLine({
              start: { x: x2, y: y2 },
              end: { x: x2 - headLen * Math.cos(angle + Math.PI / 6), y: y2 - headLen * Math.sin(angle + Math.PI / 6) },
              thickness,
              color: col,
              opacity,
            });
          }
        } else if (ann.type === 'underline' || ann.type === 'strikethrough') {
          const yNorm = ann.type === 'underline' ? ann.y + ann.height : ann.y + ann.height / 2;
          page.drawLine({
            start: { x: ann.x * pw, y: (1 - yNorm) * ph },
            end: { x: (ann.x + ann.width) * pw, y: (1 - yNorm) * ph },
            thickness: Math.max(1.5, (ann.strokeWidth || 2) * (pw / 800)),
            color: col,
            opacity,
          });
        } else if (ann.type === 'whiteout' || ann.type === 'blackout' || ann.type === 'blur') {
          const fill =
            ann.type === 'whiteout'
              ? rgb(1, 1, 1)
              : ann.type === 'blackout'
              ? rgb(0, 0, 0)
              : rgb(0.82, 0.85, 0.9);
          page.drawRectangle({
            x: ann.x * pw,
            y: (1 - ann.y - ann.height) * ph,
            width: ann.width * pw,
            height: ann.height * ph,
            color: fill,
            opacity: ann.type === 'blur' ? 0.92 : 1,
          });
        } else if (ann.type === 'text' && ann.text) {
          const size = Math.max(8, (ann.fontSize || 0.022) * ph);
          const lines = ann.text.split('\n');
          lines.forEach((line, idx) => {
            page.drawText(line, {
              x: ann.x * pw,
              y: (1 - ann.y) * ph - size * (idx + 1),
              size,
              font: helvetica,
              color: col,
              opacity,
            });
          });
        } else if (ann.type === 'sticky') {
          const boxW = Math.max(80, ann.width * pw);
          const boxH = Math.max(50, ann.height * ph);
          const bx = ann.x * pw;
          const by = (1 - ann.y) * ph - boxH;
          page.drawRectangle({
            x: bx,
            y: by,
            width: boxW,
            height: boxH,
            color: rgb(0.996, 0.953, 0.78),
            borderColor: rgb(0.96, 0.62, 0.04),
            borderWidth: 1,
            opacity: 0.95,
          });
          if (ann.text) {
            const lines = ann.text.split('\n').slice(0, 6);
            lines.forEach((line, idx) => {
              page.drawText(line.slice(0, 40), {
                x: bx + 6,
                y: by + boxH - 14 - idx * 11,
                size: 9,
                font: helvetica,
                color: rgb(0.15, 0.15, 0.15),
              });
            });
          }
        } else if (ann.type === 'image' && ann.imageDataUrl) {
          try {
            const { bytes, isPng } = dataUrlToUint8Array(ann.imageDataUrl);
            const img = isPng ? await outPdf.embedPng(bytes) : await outPdf.embedJpg(bytes);
            page.drawImage(img, {
              x: ann.x * pw,
              y: (1 - ann.y - ann.height) * ph,
              width: ann.width * pw,
              height: ann.height * ph,
              opacity,
            });
          } catch {
            // Skip invalid image formats cleanly
          }
        }
      }
    }
  }

  return await outPdf.save();
}

export async function mergePdfBuffers(buffers: ArrayBuffer[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const src = await PDFDocument.load(buf.slice(0));
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return await merged.save();
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
