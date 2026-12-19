import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Copy,
  Download,
  FilePlus2,
  FolderKanban,
  Keyboard,
  Layers,
  Moon,
  Presentation,
  RotateCw,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

export const CommandPalette: React.FC = () => {
  const open = useNuvoraStore((s) => s.commandPaletteOpen);
  const setOpen = useNuvoraStore((s) => s.setCommandPaletteOpen);
  const documents = useNuvoraStore((s) => s.documents);
  const activeTabId = useNuvoraStore((s) => s.activeTabId);
  const openTabs = useNuvoraStore((s) => s.openTabs);
  const theme = useNuvoraStore((s) => s.theme);

  const openDocument = useNuvoraStore((s) => s.openDocument);
  const setActiveView = useNuvoraStore((s) => s.setActiveView);
  const setExportModalOpen = useNuvoraStore((s) => s.setExportModalOpen);
  const setPageManagerOpen = useNuvoraStore((s) => s.setPageManagerOpen);
  const setFocusMode = useNuvoraStore((s) => s.setFocusMode);
  const setPresentationMode = useNuvoraStore((s) => s.setPresentationMode);
  const setSearchBarOpen = useNuvoraStore((s) => s.setSearchBarOpen);
  const setTabPage = useNuvoraStore((s) => s.setTabPage);
  const insertBlankPage = useNuvoraStore((s) => s.insertBlankPage);
  const rotatePages = useNuvoraStore((s) => s.rotatePages);
  const duplicatePages = useNuvoraStore((s) => s.duplicatePages);
  const toggleTheme = useNuvoraStore((s) => s.toggleTheme);
  const setShortcutHelpOpen = useNuvoraStore((s) => s.setShortcutHelpOpen);
  const setThumbnailSidebarOpen = useNuvoraStore((s) => s.setThumbnailSidebarOpen);
  const thumbnailSidebarOpen = useNuvoraStore((s) => s.thumbnailSidebarOpen);

  const [query, setQuery] = useState('');

  const activeDoc = documents.find((d) => d.id === activeTabId);
  const activeTab = openTabs.find((t) => t.documentId === activeTabId);

  const items = useMemo(() => {
    const cmds: Array<{
      id: string;
      label: string;
      group: string;
      icon: React.ComponentType<{ className?: string }>;
      run: () => void;
    }> = [
      {
        id: 'workspace',
        label: 'Go to My Workspace Dashboard',
        group: 'Navigation',
        icon: FolderKanban,
        run: () => setActiveView('dashboard'),
      },
      {
        id: 'theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        group: 'Appearance',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: 'shortcuts',
        label: 'View Keyboard Shortcuts',
        group: 'Help',
        icon: Keyboard,
        run: () => setShortcutHelpOpen(true),
      },
    ];

    if (activeDoc && activeTab) {
      const currentPg = activeDoc.pages[activeTab.currentPage - 1];
      cmds.push(
        {
          id: 'focus',
          label: 'Toggle Teacher / Focus Mode',
          group: 'Modes',
          icon: BookOpen,
          run: () => setFocusMode(true),
        },
        {
          id: 'present',
          label: 'Start Presentation Mode',
          group: 'Modes',
          icon: Presentation,
          run: () => setPresentationMode(true),
        },
        {
          id: 'export',
          label: 'Export Modified PDF',
          group: 'Document',
          icon: Download,
          run: () => setExportModalOpen(true),
        },
        {
          id: 'pagemanager',
          label: 'Open Page Manager (Reorder / Extract / Split)',
          group: 'Pages',
          icon: Layers,
          run: () => setPageManagerOpen(true),
        },
        {
          id: 'search',
          label: 'Search Text in Current PDF (Ctrl+F)',
          group: 'Navigation',
          icon: Search,
          run: () => setSearchBarOpen(true),
        },
        {
          id: 'jump',
          label: 'Jump to Specific Page...',
          group: 'Navigation',
          icon: Sparkles,
          run: () => {
            const p = window.prompt(`Jump to page (1-${activeDoc.pages.length}):`);
            const n = parseInt(p || '', 10);
            if (!isNaN(n)) setTabPage(activeDoc.id, n);
          },
        },
        {
          id: 'blank',
          label: 'Insert Blank Page After Current Page',
          group: 'Pages',
          icon: FilePlus2,
          run: () => insertBlankPage(activeDoc.id, activeTab.currentPage - 1),
        },
        {
          id: 'rotate',
          label: 'Rotate Current Page 90°',
          group: 'Pages',
          icon: RotateCw,
          run: () => currentPg && rotatePages(activeDoc.id, [currentPg.id], 90),
        },
        {
          id: 'duplicate',
          label: 'Duplicate Current Page',
          group: 'Pages',
          icon: Copy,
          run: () => currentPg && duplicatePages(activeDoc.id, [currentPg.id]),
        },
        {
          id: 'sidebar',
          label: 'Toggle Thumbnail Sidebar',
          group: 'View',
          icon: Layers,
          run: () => setThumbnailSidebarOpen(!thumbnailSidebarOpen),
        }
      );
    }

    for (const d of documents.filter((doc) => !doc.deletedAt).slice(0, 12)) {
      cmds.push({
        id: `open-${d.id}`,
        label: `Open PDF: ${d.name}`,
        group: 'Documents',
        icon: BookOpen,
        run: () => openDocument(d.id),
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return cmds;
    return cmds.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
  }, [
    activeDoc,
    activeTab,
    documents,
    query,
    theme,
    thumbnailSidebarOpen,
    duplicatePages,
    insertBlankPage,
    openDocument,
    rotatePages,
    setActiveView,
    setExportModalOpen,
    setFocusMode,
    setPageManagerOpen,
    setPresentationMode,
    setSearchBarOpen,
    setShortcutHelpOpen,
    setTabPage,
    setThumbnailSidebarOpen,
    toggleTheme,
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or PDF name..."
            className="flex-1 bg-transparent text-sm outline-none text-slate-900 dark:text-slate-100"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No matching commands.</div>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery('');
                    item.run();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{item.label}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
