import React from 'react';
import { Cloud, CloudOff, Command, FileText, FolderKanban, Loader2, Moon, Sun, User, X } from 'lucide-react';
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

  const user = useNuvoraStore((s) => s.user);
  const syncStatus = useNuvoraStore((s) => s.syncStatus);
  const setAuthModalOpen = useNuvoraStore((s) => s.setAuthModalOpen);

  return (
    <header className="h-12 bg-white/90 dark:bg-[#0d0d10]/95 backdrop-blur-md border-b border-zinc-200 dark:border-white/[0.07] flex items-center px-3 gap-2 shrink-0 select-none z-30">
      {/* Brand / Workspace Pill */}
      <button
        type="button"
        onClick={() => setActiveView('dashboard')}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold tracking-tight transition-all shrink-0 ${
          activeView === 'dashboard'
            ? 'bg-zinc-900 text-white dark:bg-white/[0.1] dark:text-white ring-1 ring-white/[0.12]'
            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
        title="My Workspace"
      >
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white shadow-xs">
          <FolderKanban className="w-3 h-3" strokeWidth={2.2} />
        </div>
        <span className="font-display text-[13px] tracking-tight">Nuvora</span>
      </button>

      <div className="w-px h-5 bg-zinc-200 dark:bg-white/[0.08] shrink-0" />

      {/* Open PDF Tabs */}
      <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {openTabs.map((tab) => {
          const doc = documents.find((d) => d.id === tab.documentId);
          if (!doc) return null;
          const isActive = activeView === 'editor' && activeTabId === tab.documentId;
          return (
            <div
              key={tab.documentId}
              onClick={() => setActiveTab(tab.documentId)}
              className={`group flex items-center gap-2 max-w-[220px] px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all shrink-0 border ${
                isActive
                  ? 'bg-indigo-50/80 dark:bg-white/[0.08] text-indigo-950 dark:text-zinc-100 border-indigo-200 dark:border-white/[0.14] shadow-xs'
                  : 'bg-transparent text-zinc-500 dark:text-zinc-400 border-transparent hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-indigo-400" strokeWidth={1.75} />
              <span className="truncate">{doc.name}</span>
              <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                {tab.currentPage}/{doc.pages.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.documentId);
                }}
                className="p-0.5 rounded-md hover:bg-zinc-200 dark:hover:bg-white/[0.12] opacity-50 group-hover:opacity-100 transition-opacity"
                title="Close tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Right Action Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100/80 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.07] hover:border-indigo-400/50 transition-colors"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Search</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded-md bg-white dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-white/[0.08]">
            ⌘K
          </kbd>
        </button>

        {/* Account & Supabase Cloud Sync Button */}
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
            user
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
              : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white shadow-sm shadow-indigo-500/20'
          }`}
          title={user ? `Signed in as ${user.email}` : 'Sign in to enable Supabase Cloud Sync'}
        >
          {user ? (
            <>
              {syncStatus === 'syncing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === 'error' ? (
                <CloudOff className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline max-w-[120px] truncate">{user.email.split('@')[0]}</span>
            </>
          ) : (
            <>
              <User className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" strokeWidth={1.75} /> : <Moon className="w-4 h-4" strokeWidth={1.75} />}
        </button>
      </div>
    </header>
  );
};
