# Nuvora — Local-First PDF Study Workspace

A calm, local-first, offline-capable PDF Study Workspace built with React, TypeScript, Vite, Tailwind CSS, PDF.js, pdf-lib, Dexie.js (IndexedDB), and Zustand.

## Features
- **My Workspace Dashboard**: Nested subject/chapter folders, multi-PDF tabs, recent, favorites, tags, global search, Trash with restore, multi-PDF merge, and full local JSON backup/restore.
- **PDF Viewer**: Single-page, continuous scroll, two-page spread, and Grid/Slide Sorter views with HiDPI canvas rendering, local PDF.js CMaps/standard fonts/WASM assets, ResizeObserver fit-to-page, text search (`Ctrl+F`), and lazy thumbnails.
- **Teacher / Focus Mode**: Distraction-free reading mode with a compact/expandable floating toolbar and slide-out drawers for Pages/Bookmarks and Tool Properties/Notes.
- **Annotation Tools**: Select, Pan, Pen, Highlighter, Eraser, Text, Rectangle, Circle, Line, Arrow, Sticky Notes, Underline, Strikethrough, Image insertion, Blur, Whiteout, and Blackout (Visual Only), with Undo/Redo and proportional text scaling.
- **Page Manager**: Grid & List views, drag-and-drop reordering, multi-select, bulk rotate/duplicate/delete, insert blank pages, replace page, import PDF pages, split/extract page ranges, and export selected pages.
- **Presentation Mode**: Fullscreen dark presentation stage with auto-hiding controls, keyboard navigation, jump-to-page, page rotation, and Escape-to-exit.
- **Notes, Bookmarks & Version History**: Document/chapter/workspace notes, page bookmarks, automatic & manual snapshots, and non-destructive restore.
- **Export**: Export modified PDFs under a new name with optional flattened annotations while keeping original PDFs intact.

## Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
