import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { Dashboard } from './components/Dashboard';
import { EditorWorkspace } from './components/EditorWorkspace';
import { TabBar } from './components/TabBar';
import { useNuvoraStore } from './store/useNuvoraStore';

export function App() {
  const init = useNuvoraStore((s) => s.init);
  const initialized = useNuvoraStore((s) => s.initialized);
  const activeView = useNuvoraStore((s) => s.activeView);
  const focusMode = useNuvoraStore((s) => s.focusMode);
  const presentationMode = useNuvoraStore((s) => s.presentationMode);
  const toasts = useNuvoraStore((s) => s.toasts);
  const dismissToast = useNuvoraStore((s) => s.dismissToast);
  const shortcutHelpOpen = useNuvoraStore((s) => s.shortcutHelpOpen);
  const setShortcutHelpOpen = useNuvoraStore((s) => s.setShortcutHelpOpen);

  useEffect(() => {
    init();
  }, [init]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useNuvoraStore.getState();
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      // Ctrl+K -> Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.setCommandPaletteOpen(!state.commandPaletteOpen);
        return;
      }

      // Ctrl+F -> Search in PDF
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && state.activeView === 'editor') {
        e.preventDefault();
        state.setSearchBarOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        if (state.commandPaletteOpen) state.setCommandPaletteOpen(false);
        else if (state.shortcutHelpOpen) state.setShortcutHelpOpen(false);
        else if (state.searchBarOpen) state.setSearchBarOpen(false);
        else if (state.focusMode) state.setFocusMode(false);
        return;
      }

      if (isInput || state.presentationMode) return;

      const docId = state.activeTabId;
      const tab = state.openTabs.find((t) => t.documentId === docId);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && docId) {
        e.preventDefault();
        if (e.shiftKey) state.redo(docId);
        else state.undo(docId);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && docId) {
        e.preventDefault();
        state.redo(docId);
        return;
      }

      if (state.activeView === 'editor' && docId && tab) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          state.setTabPage(docId, tab.currentPage + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          state.setTabPage(docId, tab.currentPage - 1);
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedAnnotationId) {
          e.preventDefault();
          state.deleteAnnotation(docId, state.selectedAnnotationId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!initialized) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 text-sm">
        Loading Nuvora Workspace...
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {!focusMode && !presentationMode && <TabBar />}
      {activeView === 'dashboard' ? <Dashboard /> : <EditorWorkspace />}

      <CommandPalette />

      {/* Keyboard Shortcuts Modal */}
      {shortcutHelpOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShortcutHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Keyboard Shortcuts</h3>
              <button type="button" onClick={() => setShortcutHelpOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['Ctrl + K', 'Open Command Palette'],
                ['Ctrl + F', 'Search text in PDF'],
                ['Ctrl + Z / Ctrl + Y', 'Undo / Redo'],
                ['← / → or PageUp / PageDown', 'Previous / Next page'],
                ['Delete / Backspace', 'Delete selected annotation'],
                ['Escape', 'Exit Focus Mode, Presentation, or modal'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">{keys}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium shadow-lg border ${
              t.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : t.type === 'success'
                ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 border-slate-800 dark:border-sky-400'
                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span>{t.text}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
