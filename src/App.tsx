import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useNuvoraStore.getState();
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.setCommandPaletteOpen(!state.commandPaletteOpen);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && state.activeView === 'editor') {
        e.preventDefault();
        state.setSearchBarOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        if (state.authModalOpen) state.setAuthModalOpen(false);
        else if (state.commandPaletteOpen) state.setCommandPaletteOpen(false);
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
      <div className="h-screen w-screen flex items-center justify-center bg-[#09090b] text-zinc-400 text-sm font-medium">
        Loading Nuvora...
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#fafaf9] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      {!focusMode && !presentationMode && <TabBar />}
      {activeView === 'dashboard' ? <Dashboard /> : <EditorWorkspace />}

      <AuthModal />
      <CommandPalette />

      {shortcutHelpOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShortcutHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200 dark:border-white/[0.1] shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold font-display">Keyboard Shortcuts</h3>
              <button type="button" onClick={() => setShortcutHelpOpen(false)} className="text-zinc-400 hover:text-zinc-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                ['Ctrl / ⌘ + K', 'Command Palette'],
                ['Ctrl / ⌘ + F', 'Search Text in PDF'],
                ['Ctrl / ⌘ + Z / Y', 'Undo / Redo'],
                ['← / → or PageUp / Down', 'Previous / Next Page'],
                ['Delete / Backspace', 'Delete Selected Annotation'],
                ['Escape', 'Exit Focus Mode, Presentation, or Modal'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between py-1.5 border-b border-zinc-100 dark:border-white/[0.06]">
                  <span className="text-zinc-600 dark:text-zinc-300">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] font-mono text-[11px] text-zinc-300">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-medium shadow-xl border backdrop-blur-md ${
              t.type === 'error'
                ? 'bg-rose-600/95 text-white border-rose-500'
                : t.type === 'success'
                ? 'bg-indigo-600/95 text-white border-indigo-400/50'
                : 'bg-[#18181b]/95 text-zinc-100 border-white/[0.1]'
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
