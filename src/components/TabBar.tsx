import React from 'react';
import { Command, FileText, FolderKanban, Moon, Sun, X } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

export const TabBar: React.FC = () => {
  const activeView = useNuvoraStore((s) => s.activeView);
  const setActiveView = useNuvoraStore((s) => s.setActiveView);
  const openTabs = useNuvoraStore((s) => s.openTabs);
  const activeTabId = useNuvoraStore((s) => s.activeTabId);
  const documents = useNuvoraStore((s) => s.documents);
  const setActiveTab = useNuvoraStore((s) => s.setActiveTab);
  const closeTab = useNuvoraStore((s) => s.closeTab);
  const theme = useNuvoraStore((s) => s.theme);
  const toggleTheme = useNuvoraStore((s) => s.toggleTheme);
  const setCommandPaletteOpen = useNuvoraStore((s) => s.setCommandPaletteOpen);

  return (
    <header className="h-11 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center px-2 gap-1 shrink-0 select-none">
      {/* Brand / Workspace button */}
      <button
        type="button"
        onClick={() => setActiveView('dashboard')}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors shrink-0 ${
          activeView === 'dashboard'
            ? 'bg-slate-900 text-white dark:bg-sky-500/20 dark:text-sky-300'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
        title="My Workspace"
      >
        <FolderKanban className="w-4 h-4" />
        <span className="tracking-tight">Nuvora</span>
      </button>

      <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1 shrink-0" />

      {/* Open PDF Tabs */}
      <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {openTabs.map((tab) => {
          const doc = documents.find((d) => d.id === tab.documentId);
          if (!doc) return null;
          const isActive = activeView === 'editor' && activeTabId === tab.documentId;
          return (
            <div
              key={tab.documentId}
              onClick={() => setActiveTab(tab.documentId)}
              className={`group flex items-center gap-2 max-w-[210px] px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors shrink-0 border ${
                isActive
                  ? 'bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-sky-200 border-sky-200 dark:border-slate-700'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-sky-500" />
              <span className="truncate">{doc.name}</span>
              <span className="text-[10px] text-slate-400 shrink-0">
                {tab.currentPage}/{doc.pages.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.documentId);
                }}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 opacity-60 group-hover:opacity-100"
                title="Close tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Right quick controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3.5 h-3.5" />
          <span>Commands</span>
          <kbd className="text-[10px] px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
