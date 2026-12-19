import React, { useState } from 'react';
import { Bookmark as BookmarkIcon, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

interface NotesBookmarksPanelProps {
  documentId: string;
  currentPage: number;
  currentPageId: string;
  mode: 'notes' | 'bookmarks';
}

export const NotesBookmarksPanel: React.FC<NotesBookmarksPanelProps> = ({
  documentId,
  currentPage,
  currentPageId,
  mode,
}) => {
  const documents = useNuvoraStore((s) => s.documents);
  const notes = useNuvoraStore((s) => s.notes);
  const bookmarks = useNuvoraStore((s) => s.bookmarksByDoc[documentId]) || [];
  const saveNote = useNuvoraStore((s) => s.saveNote);
  const deleteNote = useNuvoraStore((s) => s.deleteNote);
  const addBookmark = useNuvoraStore((s) => s.addBookmark);
  const deleteBookmark = useNuvoraStore((s) => s.deleteBookmark);
  const setTabPage = useNuvoraStore((s) => s.setTabPage);

  const doc = documents.find((d) => d.id === documentId);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteSection, setNoteSection] = useState('Chapter Notes');
  const [noteContent, setNoteContent] = useState('');
  const [noteScope, setNoteScope] = useState<'document' | 'folder' | 'workspace'>('document');
  const [bmLabel, setBmLabel] = useState('');

  if (mode === 'bookmarks') {
    return (
      <div className="flex flex-col h-full">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">Bookmark Page {currentPage}</div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={bmLabel}
              onChange={(e) => setBmLabel(e.target.value)}
              placeholder={`e.g. Important formula (p.${currentPage})`}
              className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 outline-none border border-transparent focus:border-sky-400"
            />
            <button
              type="button"
              onClick={async () => {
                await addBookmark(documentId, currentPageId, currentPage, bmLabel || `Page ${currentPage}`);
                setBmLabel('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-500"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {bookmarks.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No bookmarks yet for this PDF.</p>
          ) : (
            bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="group flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setTabPage(documentId, bm.pageNumber)}
                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                >
                  <BookmarkIcon className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{bm.label}</div>
                    <div className="text-[10px] text-slate-400">Page {bm.pageNumber}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteBookmark(documentId, bm.id)}
                  className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const relevantNotes = notes.filter((n) => {
    if (noteScope === 'document') return n.documentId === documentId;
    if (noteScope === 'folder') return n.folderId === (doc?.folderId ?? null) && n.scope === 'folder';
    return n.scope === 'workspace';
  });

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px]">
          {(['document', 'folder', 'workspace'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setNoteScope(sc)}
              className={`flex-1 py-1 rounded-md font-medium capitalize transition-colors ${
                noteScope === sc
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {sc === 'folder' ? 'Chapter' : sc}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder="Note title..."
          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 outline-none border border-transparent focus:border-sky-400"
        />
        <input
          type="text"
          value={noteSection}
          onChange={(e) => setNoteSection(e.target.value)}
          placeholder="Section (e.g. Formulas, Revision)"
          className="w-full text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 outline-none"
        />
        <textarea
          rows={3}
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder="Write study notes..."
          className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 outline-none resize-none border border-transparent focus:border-sky-400"
        />
        <button
          type="button"
          onClick={async () => {
            if (!noteTitle.trim() && !noteContent.trim()) return;
            await saveNote({
              title: noteTitle.trim() || `Page ${currentPage} Note`,
              content: noteContent.trim(),
              scope: noteScope,
              folderId: doc?.folderId ?? null,
              documentId: noteScope === 'document' ? documentId : null,
              sectionLabel: noteSection.trim() || 'General',
              pageNumber: noteScope === 'document' ? currentPage : undefined,
            });
            setNoteTitle('');
            setNoteContent('');
          }}
          className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90"
        >
          Save Note
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {relevantNotes.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No notes in this scope yet.</p>
        ) : (
          relevantNotes.map((n) => (
            <div
              key={n.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{n.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteNote(n.id)}
                  className="text-slate-400 hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <span>{n.sectionLabel}</span>
                {n.pageNumber && (
                  <button
                    type="button"
                    onClick={() => setTabPage(documentId, n.pageNumber!)}
                    className="text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Jump to p.{n.pageNumber}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
