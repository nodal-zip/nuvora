import React from 'react';
import { Cloud, CloudOff, Command, FileText, FolderKanban, Home, Loader2, Moon, Sun, User, X } from 'lucide-react';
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
    <header className="h-13 bg-white/95 dark:bg-[#151514]/95 backdrop-blur-md border-b border-[#E6E3DC] dark:border-white/[0.08] flex items-center px-3.5 gap-2 shrink-0 select-none z-30">
      {/* Home / Landing button */}
      <button
        type="button"
        onClick={() => setActiveView('landing')}
        className="p-2 rounded-xl text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-[#141413] dark:hover:text-[#F4F3EF] transition-colors shrink-0"
        title="Home / Overview"
      >
        <Home className="w-4 h-4" strokeWidth={1.6} />
      </button>

      {/* Workspace Switcher */}
      <button
        type="button"
        onClick={() => setActiveView('dashboard')}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold tracking-tight transition-all shrink-0 ${
          activeView === 'dashboard'
            ? 'bg-[#141413] text-[#FAF9F6] dark:bg-[#F4F3EF] dark:text-[#111110]'
            : 'text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#141413] dark:hover:text-[#F4F3EF]'
        }`}
        title="My Workspace"
      >
        <FolderKanban className="w-3.5 h-3.5" strokeWidth={1.75} />
        <span>Workspace</span>
      </button>

      <div className="w-px h-5 bg-[#E6E3DC] dark:bg-white/[0.08] shrink-0" />

      {/* Open Document Tabs */}
      <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {openTabs.map((tab) => {
          const doc = documents.find((d) => d.id === tab.documentId);
          if (!doc) return null;
          const isActive = activeView === 'editor' && activeTabId === tab.documentId;
          return (
            <div
              key={tab.documentId}
              onClick={() => setActiveTab(tab.documentId)}
              className={`group flex items-center gap-2 max-w-[230px] px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all shrink-0 border ${
                isActive
                  ? 'bg-[#F7F6F2] dark:bg-white/[0.08] text-[#141413] dark:text-[#F4F3EF] border-[#D8D4CA] dark:border-white/[0.14]'
                  : 'bg-transparent text-[#6B6760] dark:text-[#9A968E] border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-[#C85A32]" strokeWidth={1.6} />
              <span className="truncate">{doc.name}</span>
              <span className="text-[10px] font-mono text-[#6B6760]/70 dark:text-[#9A968E]/70 shrink-0">
                {tab.currentPage}/{doc.pages.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.documentId);
                }}
                className="p-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10 opacity-50 group-hover:opacity-100 transition-opacity"
                title="Close tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-[#6B6760] dark:text-[#9A968E] bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] hover:border-[#141413]/30 dark:hover:border-white/20 transition-colors"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Commands</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-white/[0.06] border border-[#E6E3DC] dark:border-white/[0.08]">
            ⌘K
          </kbd>
        </button>

        {/* Cloud Account & Sync Button */}
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
            user
              ? 'bg-emerald-500/10 border-emerald-600/25 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15'
              : 'bg-[#141413] dark:bg-[#F4F3EF] border-transparent text-[#FAF9F6] dark:text-[#111110] hover:opacity-90'
          }`}
          title={user ? `Cloud Sync Active (${user.email})` : 'Sign in for Supabase Cloud Sync'}
        >
          {user ? (
            <>
              {syncStatus === 'syncing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === 'error' ? (
                <CloudOff className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <Cloud className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span className="hidden sm:inline max-w-[120px] truncate">{user.email.split('@')[0]}</span>
            </>
          ) : (
            <>
              <User className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sign In</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" strokeWidth={1.6} /> : <Moon className="w-4 h-4" strokeWidth={1.6} />}
        </button>
      </div>
    </header>
  );
};
