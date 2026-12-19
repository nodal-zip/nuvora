import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Cloud,
  FilePlus2,
  FolderKanban,
  Layers,
  Moon,
  PenTool,
  ShieldCheck,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

const EASE = [0.22, 1, 0.36, 1] as const;

export const LandingPage: React.FC = () => {
  const theme = useNuvoraStore((s) => s.theme);
  const toggleTheme = useNuvoraStore((s) => s.toggleTheme);
  const user = useNuvoraStore((s) => s.user);
  const setActiveView = useNuvoraStore((s) => s.setActiveView);
  const setAuthModalOpen = useNuvoraStore((s) => s.setAuthModalOpen);
  const importPdfFiles = useNuvoraStore((s) => s.importPdfFiles);
  const openDocument = useNuvoraStore((s) => s.openDocument);
  const documents = useNuvoraStore((s) => s.documents);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const activeDocCount = documents.filter((d) => !d.deletedAt).length;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const created = await importPdfFiles(files, null);
    if (created.length > 0) {
      await openDocument(created[0].id);
    } else {
      setActiveView('dashboard');
    }
  };

  return (
    <div
      className="flex-1 overflow-y-auto nuvora-paper-bg text-[#141413] dark:text-[#F4F3EF]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Minimal Editorial Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#F7F6F2]/85 dark:bg-[#111110]/85 border-b border-[#E6E3DC] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] flex items-center justify-center font-serif-editorial text-lg font-semibold">
              N
            </div>
            <span className="text-[15px] font-semibold tracking-tight">Nuvora</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-[#6B6760] dark:text-[#9A968E]">
            <a href="#features" className="hover:text-[#141413] dark:hover:text-[#F4F3EF] transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-[#141413] dark:hover:text-[#F4F3EF] transition-colors">
              Focus Studio
            </a>
            <a href="#sync" className="hover:text-[#141413] dark:hover:text-[#F4F3EF] transition-colors">
              Cloud Sync
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-[#6B6760] dark:text-[#9A968E] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" strokeWidth={1.6} /> : <Moon className="w-4 h-4" strokeWidth={1.6} />}
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#E6E3DC] dark:border-white/[0.1] bg-white/70 dark:bg-white/[0.04] hover:border-[#141413]/30 dark:hover:border-white/25 transition-colors"
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{user ? user.email.split('@')[0] : 'Sign In'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] hover:opacity-90 transition-opacity"
            >
              <span>{activeDocCount > 0 ? `Workspace (${activeDocCount})` : 'Open Workspace'}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.1] text-[11px] font-medium text-[#6B6760] dark:text-[#9A968E] shadow-xs mb-8"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
          <span>Local-first PDF Studio • Private Supabase Cloud Sync</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08, ease: EASE }}
          className="font-serif-editorial text-5xl sm:text-6xl md:text-7xl leading-[1.03] text-[#141413] dark:text-[#F4F3EF] max-w-4xl mx-auto"
        >
          A quieter studio for <span className="italic text-[#C85A32]">studying</span> your PDFs.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.16, ease: EASE }}
          className="mt-6 text-sm sm:text-base text-[#6B6760] dark:text-[#9A968E] max-w-2xl mx-auto leading-relaxed"
        >
          Organize lecture notes by subject, annotate black-board or scanned slides with crisp ink, add or delete pages in one click, and keep everything backed up to your private cloud account.
        </motion.p>

        {/* Primary CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.24, ease: EASE }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] hover:opacity-90 transition-all shadow-lg shadow-black/10"
          >
            <FolderKanban className="w-4 h-4" strokeWidth={1.75} />
            <span>Enter Study Workspace</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.12] hover:border-[#C85A32]/60 transition-all"
          >
            <Upload className="w-4 h-4 text-[#C85A32]" strokeWidth={1.75} />
            <span>Open a PDF Immediately</span>
          </button>
        </motion.div>

        {/* Interactive Dropzone + Studio Frame */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.32, ease: EASE }}
          className="mt-14"
        >
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-3xl p-1.5 bg-white/80 dark:bg-[#191917]/90 border transition-all shadow-2xl shadow-black/[0.06] dark:shadow-black/40 ${
              dragging
                ? 'border-[#C85A32] ring-4 ring-[#C85A32]/15 scale-[1.01]'
                : 'border-[#E6E3DC] dark:border-white/[0.09] hover:border-[#C85A32]/40'
            }`}
          >
            <div className="rounded-[20px] bg-[#FAF9F6] dark:bg-[#121211] border border-[#EAE7E0] dark:border-white/[0.06] overflow-hidden">
              {/* Mockup Window Chrome */}
              <div className="px-5 py-3 border-b border-[#EAE7E0] dark:border-white/[0.06] flex items-center justify-between bg-white/60 dark:bg-[#171715]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E6E3DC] dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E6E3DC] dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E6E3DC] dark:bg-white/15" />
                </div>
                <div className="text-[11px] font-mono text-[#6B6760] dark:text-[#9A968E]">
                  Physics / Kinematics — Lecture 05.pdf
                </div>
                <div className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#C85A32]/10 text-[#C85A32]">
                  Synced
                </div>
              </div>

              {/* Drop Invitation Inside Studio Frame */}
              <div className="py-16 px-6 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#141413]/5 dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] flex items-center justify-center mb-4">
                  <FilePlus2 className="w-5 h-5 text-[#C85A32]" strokeWidth={1.6} />
                </div>
                <p className="text-sm font-semibold">Drop any class notes PDF here to open directly in Studio</p>
                <p className="text-xs text-[#6B6760] dark:text-[#9A968E] mt-1">
                  Supports dark-board handwritten notes, scanned PDFs, multi-page merge, and offline editing.
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Four Pillars Feature Grid */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-20">
        <div className="mb-12 max-w-xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#C85A32] mb-2">Crafted for focus</div>
          <h2 className="font-serif-editorial text-4xl sm:text-5xl leading-tight">
            Everything a serious student needs. Nothing that gets in the way.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Layers,
              title: 'Effortless Page Studio',
              desc: 'Add blank sheets, import pages from other PDFs, delete, duplicate, rotate, or drag-reorder directly from the sidebar.',
            },
            {
              icon: PenTool,
              title: 'Precision Annotations',
              desc: 'Smooth pen, highlighter, shapes, sticky notes, blur, whiteout, and lossless pdf-lib export that preserves your original.',
            },
            {
              icon: BookOpen,
              title: 'Teacher & Focus Mode',
              desc: 'Hide every panel and keep only your document with a calm floating toolbar — plus a dedicated Presentation stage.',
            },
            {
              icon: Cloud,
              title: 'Supabase Cloud Backup',
              desc: 'Instant offline IndexedDB speed, paired with private per-user Supabase authentication, database sync, and PDF storage.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: idx * 0.08, ease: EASE }}
                className="p-6 rounded-2xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.08] flex flex-col justify-between hover:border-[#C85A32]/40 transition-colors"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#F7F6F2] dark:bg-white/[0.05] border border-[#E6E3DC] dark:border-white/[0.08] flex items-center justify-center mb-5 text-[#141413] dark:text-[#F4F3EF]">
                    <Icon className="w-5 h-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-sm font-semibold mb-2">{item.title}</h3>
                  <p className="text-xs text-[#6B6760] dark:text-[#9A968E] leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Security & Cloud Sync Band */}
      <section id="sync" className="max-w-6xl mx-auto px-6 pb-24">
        <div className="rounded-3xl p-8 sm:p-12 bg-[#141413] dark:bg-[#191917] text-[#FAF9F6] border border-white/[0.08] flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs text-[#E89B7E] font-medium mb-3">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.6} />
              <span>Private by architecture</span>
            </div>
            <h2 className="font-serif-editorial text-3xl sm:text-4xl leading-tight">
              Your notes stay yours — offline on your device and encrypted in your private account.
            </h2>
            <p className="text-xs sm:text-sm text-white/65 mt-3 leading-relaxed">
              Create a free account in seconds to auto-backup every PDF, folder, bookmark, and annotation to Supabase with Row Level Security.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-5 py-3 rounded-xl text-xs font-semibold bg-[#FAF9F6] text-[#141413] hover:opacity-90 transition-opacity"
            >
              {user ? 'Manage Cloud Account' : 'Create Free Account'}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="px-5 py-3 rounded-xl text-xs font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition-colors"
            >
              Continue Locally
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E6E3DC] dark:border-white/[0.08] py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B6760] dark:text-[#9A968E]">
          <div className="font-medium text-[#141413] dark:text-[#F4F3EF]">Nuvora Study Workspace</div>
          <div>Local-First • HiDPI PDF.js • Supabase Sync • Non-Destructive Export</div>
        </div>
      </footer>
    </div>
  );
};
