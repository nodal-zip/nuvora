import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, X } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { PdfDocumentMeta } from '../types/nuvora';
import { PdfPageCanvas } from './PdfPageCanvas';

interface PresentationModeProps {
  doc: PdfDocumentMeta;
  initialPage: number;
  onExit: () => void;
}

export const PresentationMode: React.FC<PresentationModeProps> = ({ doc, initialPage, onExit }) => {
  const rotatePages = useNuvoraStore((s) => s.rotatePages);
  const setTabPage = useNuvoraStore((s) => s.setTabPage);

  const [pageIdx, setPageIdx] = useState(Math.max(0, Math.min(initialPage - 1, doc.pages.length - 1)));
  const [controlsVisible, setControlsVisible] = useState(true);
  const [jumpInput, setJumpInput] = useState('');
  const [stageSize, setStageSize] = useState({ width: window.innerWidth - 48, height: window.innerHeight - 64 });

  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (el && !document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    }

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        onExit();
      }
    };

    const onResize = () => {
      setStageSize({ width: window.innerWidth - 48, height: window.innerHeight - 64 });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        onExit();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        setPageIdx((p) => Math.min(doc.pages.length - 1, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setPageIdx((p) => Math.max(0, p - 1));
      } else if (e.key === 'Home') {
        setPageIdx(0);
      } else if (e.key === 'End') {
        setPageIdx(doc.pages.length - 1);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [doc.pages.length, onExit]);

  useEffect(() => {
    setTabPage(doc.id, pageIdx + 1);
  }, [doc.id, pageIdx, setTabPage]);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2600);
  };

  const currentDesc = doc.pages[pageIdx];

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center select-none overflow-hidden"
    >
      {currentDesc && (
        <PdfPageCanvas
          documentId={doc.id}
          originalBlobId={doc.originalBlobId}
          page={currentDesc}
          fitMode="page"
          zoom={1}
          maxWidth={stageSize.width}
          maxHeight={stageSize.height}
          interactive={false}
          showAnnotations={true}
        />
      )}

      {/* Auto-hiding Controls */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 text-white shadow-2xl transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
          disabled={pageIdx <= 0}
          className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30"
          title="Previous slide"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const num = parseInt(jumpInput, 10);
            if (!isNaN(num) && num >= 1 && num <= doc.pages.length) {
              setPageIdx(num - 1);
            }
            setJumpInput('');
          }}
          className="flex items-center gap-1.5 text-xs"
        >
          <input
            type="text"
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            placeholder={`${pageIdx + 1}`}
            className="w-10 text-center bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-white outline-none"
          />
          <span className="text-slate-400">/ {doc.pages.length}</span>
        </form>

        <button
          type="button"
          onClick={() => setPageIdx((p) => Math.min(doc.pages.length - 1, p + 1))}
          disabled={pageIdx >= doc.pages.length - 1}
          className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-30"
          title="Next slide"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <div className="w-px h-5 bg-slate-700 mx-1" />

        {currentDesc && (
          <button
            type="button"
            onClick={() => rotatePages(doc.id, [currentDesc.id], 90)}
            className="p-1.5 rounded-lg hover:bg-slate-800"
            title="Rotate page"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            onExit();
          }}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-xs font-medium"
          title="Exit Presentation (Esc)"
        >
          <X className="w-3.5 h-3.5" />
          <span>Exit</span>
        </button>
      </div>
    </div>
  );
};
