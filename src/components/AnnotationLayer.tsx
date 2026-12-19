import React, { useRef, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';
import type { Annotation, Point } from '../types/nuvora';

interface AnnotationLayerProps {
  documentId: string;
  pageId: string;
  width: number;
  height: number;
  interactive?: boolean;
}

export const AnnotationLayer: React.FC<AnnotationLayerProps> = ({
  documentId,
  pageId,
  width,
  height,
  interactive = true,
}) => {
  const annotations = useNuvoraStore((s) => s.annotationsByDoc[documentId]) || [];
  const pageAnnotations = annotations.filter((a) => a.pageId === pageId);

  const activeTool = useNuvoraStore((s) => s.activeTool);
  const toolColor = useNuvoraStore((s) => s.toolColor);
  const toolStrokeWidth = useNuvoraStore((s) => s.toolStrokeWidth);
  const toolOpacity = useNuvoraStore((s) => s.toolOpacity);
  const selectedAnnotationId = useNuvoraStore((s) => s.selectedAnnotationId);

  const setSelectedAnnotationId = useNuvoraStore((s) => s.setSelectedAnnotationId);
  const addAnnotation = useNuvoraStore((s) => s.addAnnotation);
  const updateAnnotation = useNuvoraStore((s) => s.updateAnnotation);
  const deleteAnnotation = useNuvoraStore((s) => s.deleteAnnotation);
  const duplicateAnnotation = useNuvoraStore((s) => s.duplicateAnnotation);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pendingImagePoint = useRef<Point | null>(null);

  const [draft, setDraft] = useState<Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'> | null>(null);
  const [dragging, setDragging] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    orig: Annotation;
  } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const getNormPoint = (e: React.PointerEvent): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = async (e: React.PointerEvent) => {
    if (!interactive || activeTool === 'pan') return;
    if ((e.target as HTMLElement).closest('[data-ann-control="true"]')) return;

    const pt = getNormPoint(e);

    if (activeTool === 'select') {
      setSelectedAnnotationId(null);
      setEditingTextId(null);
      return;
    }

    if (activeTool === 'eraser') return;

    if (activeTool === 'text') {
      e.stopPropagation();
      const created = await addAnnotation({
        documentId,
        pageId,
        type: 'text',
        color: toolColor,
        strokeWidth: toolStrokeWidth,
        opacity: toolOpacity,
        x: pt.x,
        y: pt.y,
        width: 0.28,
        height: 0.06,
        text: 'Note text',
        fontSize: 0.022,
      });
      setSelectedAnnotationId(created.id);
      setEditingTextId(created.id);
      return;
    }

    if (activeTool === 'sticky') {
      e.stopPropagation();
      const created = await addAnnotation({
        documentId,
        pageId,
        type: 'sticky',
        color: '#f59e0b',
        strokeWidth: 1,
        opacity: 0.96,
        x: Math.min(0.78, pt.x),
        y: Math.min(0.84, pt.y),
        width: 0.2,
        height: 0.14,
        text: 'Study note...',
        fontSize: 0.017,
      });
      setSelectedAnnotationId(created.id);
      setEditingTextId(created.id);
      return;
    }

    if (activeTool === 'image') {
      e.stopPropagation();
      pendingImagePoint.current = pt;
      imageInputRef.current?.click();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      setDraft({
        documentId,
        pageId,
        type: activeTool,
        color: activeTool === 'highlighter' ? (toolColor === '#0ea5e9' ? '#facc15' : toolColor) : toolColor,
        strokeWidth: activeTool === 'highlighter' ? Math.max(12, toolStrokeWidth * 3.5) : toolStrokeWidth,
        opacity: activeTool === 'highlighter' ? Math.min(0.38, toolOpacity) : toolOpacity,
        points: [pt],
        x: pt.x,
        y: pt.y,
        width: 0,
        height: 0,
      });
      return;
    }

    setDraft({
      documentId,
      pageId,
      type: activeTool,
      color:
        activeTool === 'whiteout'
          ? '#ffffff'
          : activeTool === 'blackout'
          ? '#000000'
          : activeTool === 'blur'
          ? '#cbd5e1'
          : toolColor,
      strokeWidth: toolStrokeWidth,
      opacity: activeTool === 'whiteout' || activeTool === 'blackout' ? 1 : toolOpacity,
      x: pt.x,
      y: pt.y,
      width: 0,
      height: 0,
      x2: pt.x,
      y2: pt.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!interactive) return;

    if (dragging) {
      const pt = getNormPoint(e);
      const dx = pt.x - dragging.startX;
      const dy = pt.y - dragging.startY;
      const orig = dragging.orig;

      if (dragging.mode === 'move') {
        if (orig.points) {
          updateAnnotation(documentId, orig.id, {
            x: Math.max(0, Math.min(0.98, orig.x + dx)),
            y: Math.max(0, Math.min(0.98, orig.y + dy)),
            points: orig.points.map((p) => ({
              x: Math.max(0, Math.min(1, p.x + dx)),
              y: Math.max(0, Math.min(1, p.y + dy)),
            })),
          });
        } else if (orig.type === 'line' || orig.type === 'arrow') {
          updateAnnotation(documentId, orig.id, {
            x: Math.max(0, Math.min(1, orig.x + dx)),
            y: Math.max(0, Math.min(1, orig.y + dy)),
            x2: Math.max(0, Math.min(1, (orig.x2 ?? orig.x) + dx)),
            y2: Math.max(0, Math.min(1, (orig.y2 ?? orig.y) + dy)),
          });
        } else {
          updateAnnotation(documentId, orig.id, {
            x: Math.max(0, Math.min(1 - orig.width, orig.x + dx)),
            y: Math.max(0, Math.min(1 - orig.height, orig.y + dy)),
          });
        }
      } else {
        updateAnnotation(documentId, orig.id, {
          width: Math.max(0.03, Math.min(1 - orig.x, orig.width + dx)),
          height: Math.max(0.02, Math.min(1 - orig.y, orig.height + dy)),
        });
      }
      return;
    }

    if (!draft) return;
    const pt = getNormPoint(e);

    if (draft.type === 'pen' || draft.type === 'highlighter') {
      const pts = [...(draft.points || []), pt];
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      setDraft({
        ...draft,
        points: pts,
        x: minX,
        y: minY,
        width: Math.max(...xs) - minX,
        height: Math.max(...ys) - minY,
      });
    } else if (draft.type === 'line' || draft.type === 'arrow') {
      setDraft({ ...draft, x2: pt.x, y2: pt.y, width: Math.abs(pt.x - draft.x), height: Math.abs(pt.y - draft.y) });
    } else {
      const startX = draft.x2 ?? draft.x;
      const startY = draft.y2 ?? draft.y;
      setDraft({
        ...draft,
        x: Math.min(startX, pt.x),
        y: Math.min(startY, pt.y),
        width: Math.abs(pt.x - startX),
        height: Math.abs(pt.y - startY),
      });
    }
  };

  const handlePointerUp = async () => {
    if (dragging) {
      setDragging(null);
      return;
    }
    if (!draft) return;
    const toSave = { ...draft };
    setDraft(null);

    if (toSave.type === 'pen' || toSave.type === 'highlighter') {
      if ((toSave.points?.length || 0) >= 2) {
        await addAnnotation(toSave);
      }
      return;
    }

    if (toSave.type === 'line' || toSave.type === 'arrow') {
      const dist = Math.hypot((toSave.x2 ?? toSave.x) - toSave.x, (toSave.y2 ?? toSave.y) - toSave.y);
      if (dist > 0.008) {
        const saved = await addAnnotation(toSave);
        setSelectedAnnotationId(saved.id);
      }
      return;
    }

    if (toSave.width > 0.01 || toSave.height > 0.008) {
      delete toSave.x2;
      delete toSave.y2;
      const saved = await addAnnotation(toSave);
      setSelectedAnnotationId(saved.id);
    }
  };

  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const pt = pendingImagePoint.current || { x: 0.2, y: 0.2 };
      const created = await addAnnotation({
        documentId,
        pageId,
        type: 'image',
        color: '#000000',
        strokeWidth: 1,
        opacity: 1,
        x: Math.min(0.7, pt.x),
        y: Math.min(0.7, pt.y),
        width: 0.28,
        height: 0.22,
        imageDataUrl: reader.result as string,
      });
      setSelectedAnnotationId(created.id);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const allItems: Array<Annotation & { isDraft?: boolean }> = [
    ...pageAnnotations,
    ...(draft ? [{ ...draft, id: '__draft__', createdAt: 0, updatedAt: 0, isDraft: true }] : []),
  ];

  const cursorClass = !interactive
    ? 'pointer-events-none'
    : activeTool === 'pan'
    ? 'pointer-events-none'
    : activeTool === 'select'
    ? 'cursor-default'
    : activeTool === 'eraser'
    ? 'cursor-cell'
    : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      style={{ width, height }}
      className={`absolute inset-0 select-none touch-none ${cursorClass}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleImageSelected}
      />

      {/* SVG vector layer for strokes, shapes, lines, arrows */}
      <svg width={width} height={height} className="absolute inset-0 overflow-visible pointer-events-none">
        <defs>
          {allItems
            .filter((a) => a.type === 'arrow')
            .map((a) => (
              <marker
                key={`arrow-${a.id}`}
                id={`arrow-${a.id}`}
                markerWidth="10"
                markerHeight="10"
                refX="7"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L8,3 z" fill={a.color} />
              </marker>
            ))}
        </defs>

        {allItems.map((ann) => {
          const isErasable = interactive && activeTool === 'eraser' && !ann.isDraft;
          const isSelectable = interactive && activeTool === 'select' && !ann.isDraft;
          const pointerStyle = isErasable || isSelectable ? 'pointer-events-auto cursor-pointer' : '';

          const onSvgItemDown = (ev: React.PointerEvent) => {
            if (isErasable) {
              ev.stopPropagation();
              deleteAnnotation(documentId, ann.id);
              return;
            }
            if (isSelectable) {
              ev.stopPropagation();
              setSelectedAnnotationId(ann.id);
              const pt = getNormPoint(ev);
              setDragging({ id: ann.id, mode: 'move', startX: pt.x, startY: pt.y, orig: ann });
            }
          };

          const sw = Math.max(1.5, ann.strokeWidth * (width / 800));

          if ((ann.type === 'pen' || ann.type === 'highlighter') && ann.points) {
            const pts = ann.points.map((p) => `${p.x * width},${p.y * height}`).join(' ');
            return (
              <polyline
                key={ann.id}
                points={pts}
                fill="none"
                stroke={ann.color}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={ann.opacity}
                className={pointerStyle}
                onPointerDown={onSvgItemDown}
              />
            );
          }

          if (ann.type === 'rectangle') {
            return (
              <rect
                key={ann.id}
                x={ann.x * width}
                y={ann.y * height}
                width={ann.width * width}
                height={ann.height * height}
                fill="transparent"
                stroke={ann.color}
                strokeWidth={sw}
                strokeOpacity={ann.opacity}
                className={pointerStyle}
                onPointerDown={onSvgItemDown}
              />
            );
          }

          if (ann.type === 'circle') {
            return (
              <ellipse
                key={ann.id}
                cx={(ann.x + ann.width / 2) * width}
                cy={(ann.y + ann.height / 2) * height}
                rx={(ann.width * width) / 2}
                ry={(ann.height * height) / 2}
                fill="transparent"
                stroke={ann.color}
                strokeWidth={sw}
                strokeOpacity={ann.opacity}
                className={pointerStyle}
                onPointerDown={onSvgItemDown}
              />
            );
          }

          if (ann.type === 'line' || ann.type === 'arrow') {
            return (
              <line
                key={ann.id}
                x1={ann.x * width}
                y1={ann.y * height}
                x2={(ann.x2 ?? ann.x + ann.width) * width}
                y2={(ann.y2 ?? ann.y + ann.height) * height}
                stroke={ann.color}
                strokeWidth={sw}
                strokeOpacity={ann.opacity}
                strokeLinecap="round"
                markerEnd={ann.type === 'arrow' ? `url(#arrow-${ann.id})` : undefined}
                className={pointerStyle}
                onPointerDown={onSvgItemDown}
              />
            );
          }

          if (ann.type === 'underline' || ann.type === 'strikethrough') {
            const yPos = ann.type === 'underline' ? (ann.y + ann.height) * height : (ann.y + ann.height / 2) * height;
            return (
              <line
                key={ann.id}
                x1={ann.x * width}
                y1={yPos}
                x2={(ann.x + ann.width) * width}
                y2={yPos}
                stroke={ann.color}
                strokeWidth={Math.max(2, sw)}
                strokeOpacity={ann.opacity}
                className={pointerStyle}
                onPointerDown={onSvgItemDown}
              />
            );
          }

          return null;
        })}
      </svg>

      {/* HTML layer for text, sticky notes, images, blur/whiteout/blackout & selection boxes */}
      {allItems.map((ann) => {
        const isSelected = interactive && selectedAnnotationId === ann.id && !ann.isDraft;
        const isBoxType =
          ann.type === 'text' ||
          ann.type === 'sticky' ||
          ann.type === 'image' ||
          ann.type === 'blur' ||
          ann.type === 'whiteout' ||
          ann.type === 'blackout';

        if (!isBoxType && !isSelected) return null;

        const left = ann.x * width;
        const top = ann.y * height;
        const boxW = Math.max(24, ann.width * width);
        const boxH = Math.max(20, ann.height * height);
        const fontSizePx = Math.max(10, (ann.fontSize || 0.022) * height);

        return (
          <div
            key={`box-${ann.id}`}
            style={{ left, top, width: boxW, height: boxH }}
            className={`absolute ${
              isSelected ? 'ring-2 ring-sky-500 ring-offset-1' : ''
            } ${interactive && (activeTool === 'select' || activeTool === 'eraser') ? 'pointer-events-auto' : 'pointer-events-none'}`}
            onPointerDown={(ev) => {
              if (!interactive || ann.isDraft) return;
              if (activeTool === 'eraser') {
                ev.stopPropagation();
                deleteAnnotation(documentId, ann.id);
                return;
              }
              if (activeTool === 'select') {
                ev.stopPropagation();
                setSelectedAnnotationId(ann.id);
                const pt = getNormPoint(ev);
                setDragging({ id: ann.id, mode: 'move', startX: pt.x, startY: pt.y, orig: ann });
              }
            }}
            onDoubleClick={(ev) => {
              if (interactive && (ann.type === 'text' || ann.type === 'sticky')) {
                ev.stopPropagation();
                setEditingTextId(ann.id);
              }
            }}
          >
            {ann.type === 'whiteout' && <div className="w-full h-full bg-white rounded-xs" />}
            {ann.type === 'blackout' && (
              <div
                className="w-full h-full bg-black rounded-xs"
                title="Blackout (Visual Only — does not strip underlying PDF text)"
              />
            )}
            {ann.type === 'blur' && (
              <div className="w-full h-full backdrop-blur-md bg-slate-200/60 dark:bg-slate-800/60 rounded-xs border border-slate-300/40" />
            )}

            {ann.type === 'image' && ann.imageDataUrl && (
              <img
                src={ann.imageDataUrl}
                alt="Inserted annotation"
                className="w-full h-full object-contain pointer-events-none"
                style={{ opacity: ann.opacity }}
              />
            )}

            {ann.type === 'text' &&
              (editingTextId === ann.id ? (
                <textarea
                  autoFocus
                  data-ann-control="true"
                  value={ann.text || ''}
                  onChange={(e) => updateAnnotation(documentId, ann.id, { text: e.target.value })}
                  onBlur={() => setEditingTextId(null)}
                  style={{ color: ann.color, fontSize: fontSizePx, opacity: ann.opacity }}
                  className="w-full h-full bg-white/85 dark:bg-slate-900/85 border border-sky-400 rounded px-1 py-0.5 resize-none outline-none leading-tight"
                />
              ) : (
                <div
                  style={{ color: ann.color, fontSize: fontSizePx, opacity: ann.opacity }}
                  className="w-full h-full whitespace-pre-wrap break-words leading-tight px-0.5 font-medium"
                >
                  {ann.text}
                </div>
              ))}

            {ann.type === 'sticky' && (
              <div className="w-full h-full rounded-md bg-amber-100/95 border border-amber-400 shadow-sm p-1.5 flex flex-col text-slate-900">
                {editingTextId === ann.id ? (
                  <textarea
                    autoFocus
                    data-ann-control="true"
                    value={ann.text || ''}
                    onChange={(e) => updateAnnotation(documentId, ann.id, { text: e.target.value })}
                    onBlur={() => setEditingTextId(null)}
                    style={{ fontSize: Math.max(10, fontSizePx * 0.9) }}
                    className="w-full h-full bg-transparent resize-none outline-none leading-snug"
                  />
                ) : (
                  <div
                    style={{ fontSize: Math.max(10, fontSizePx * 0.9) }}
                    className="w-full h-full overflow-hidden whitespace-pre-wrap leading-snug"
                  >
                    {ann.text}
                  </div>
                )}
              </div>
            )}

            {/* Floating action bar & resize handle when selected */}
            {isSelected && (
              <>
                <div
                  data-ann-control="true"
                  className="absolute -top-8 right-0 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 shadow-md text-xs z-20"
                >
                  <button
                    type="button"
                    title="Duplicate"
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateAnnotation(documentId, ann.id);
                    }}
                    className="p-1 hover:text-sky-300"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAnnotation(documentId, ann.id);
                    }}
                    className="p-1 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {ann.type !== 'pen' && ann.type !== 'highlighter' && ann.type !== 'line' && ann.type !== 'arrow' && (
                  <div
                    data-ann-control="true"
                    onPointerDown={(ev) => {
                      ev.stopPropagation();
                      const pt = getNormPoint(ev);
                      setDragging({ id: ann.id, mode: 'resize', startX: pt.x, startY: pt.y, orig: ann });
                    }}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-sky-500 border-2 border-white rounded-full cursor-nwse-resize shadow z-20"
                  />
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};
