import React, { useEffect, useRef, useState } from 'react';
import { getPdfDocumentByBlobId, renderPdfPageToCanvas } from '../lib/pdfEngine';
import type { FitMode, PageDescriptor } from '../types/nuvora';
import { AnnotationLayer } from './AnnotationLayer';

interface PdfPageCanvasProps {
  documentId: string;
  originalBlobId: string;
  page: PageDescriptor;
  fitMode: FitMode;
  zoom: number;
  maxWidth?: number;
  maxHeight?: number;
  interactive?: boolean;
  showAnnotations?: boolean;
  className?: string;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  documentId,
  originalBlobId,
  page,
  fitMode,
  zoom,
  maxWidth = 900,
  maxHeight = 1100,
  interactive = true,
  showAnnotations = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 595, height: 842 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    async function render() {
      setError(null);

      // Handle blank page cleanly
      if (page.kind === 'blank') {
        const baseW = page.rotation % 180 === 0 ? page.width || 595.28 : page.height || 841.89;
        const baseH = page.rotation % 180 === 0 ? page.height || 841.89 : page.width || 595.28;

        let scale = zoom;
        if (fitMode === 'page') {
          scale = Math.min(maxWidth / baseW, maxHeight / baseH);
        } else if (fitMode === 'width') {
          scale = maxWidth / baseW;
        }
        scale = Math.max(0.15, Math.min(4, scale));
        const w = Math.floor(baseW * scale);
        const h = Math.floor(baseH * scale);
        if (!cancelled) {
          setDims({ width: w, height: h });
          const canvas = canvasRef.current;
          if (canvas) {
            canvas.width = w;
            canvas.height = h;
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, w, h);
            }
          }
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        const blobId = page.blobId || originalBlobId;
        const pdfDoc = await getPdfDocumentByBlobId(blobId);
        if (cancelled) return;

        const pdfPage = await pdfDoc.getPage(page.sourcePageNumber || 1);
        if (cancelled) return;

        const effectiveRot = ((pdfPage.rotate || 0) + (page.rotation || 0)) % 360;
        const unscaled = pdfPage.getViewport({ scale: 1, rotation: effectiveRot });

        let scale = zoom;
        if (fitMode === 'page') {
          scale = Math.min(maxWidth / unscaled.width, maxHeight / unscaled.height);
        } else if (fitMode === 'width') {
          scale = maxWidth / unscaled.width;
        }
        scale = Math.max(0.15, Math.min(4, scale));

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const rendered = await renderPdfPageToCanvas({
          canvas,
          page: pdfPage,
          scale,
          rotation: page.rotation || 0,
        });

        if (!cancelled) {
          setDims(rendered);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to render page';
          setError(msg);
          setLoading(false);
        }
      }
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [page.id, page.kind, page.blobId, page.sourcePageNumber, page.rotation, originalBlobId, fitMode, zoom, maxWidth, maxHeight]);

  return (
    <div
      style={{ width: dims.width, height: dims.height }}
      className={`relative bg-white shadow-md rounded-xs overflow-hidden shrink-0 ${className}`}
    >
      <canvas
        key={`${page.id}-${page.blobId || originalBlobId}-${page.sourcePageNumber || 0}`}
        ref={canvasRef}
        className="block"
      />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/40 pointer-events-none">
          <div className="w-5 h-5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-4 bg-rose-50 text-rose-700 text-xs text-center">
          {error}
        </div>
      )}
      {showAnnotations && !error && (
        <AnnotationLayer
          documentId={documentId}
          pageId={page.id}
          width={dims.width}
          height={dims.height}
          interactive={interactive}
        />
      )}
    </div>
  );
};
