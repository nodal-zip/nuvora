import React, { useState } from 'react';
import { CheckCircle2, Cloud, Lock, LogOut, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useNuvoraStore } from '../store/useNuvoraStore';

export const AuthModal: React.FC = () => {
  const open = useNuvoraStore((s) => s.authModalOpen);
  const setOpen = useNuvoraStore((s) => s.setAuthModalOpen);
  const user = useNuvoraStore((s) => s.user);
  const syncStatus = useNuvoraStore((s) => s.syncStatus);
  const lastSyncedAt = useNuvoraStore((s) => s.lastSyncedAt);
  const signIn = useNuvoraStore((s) => s.signIn);
  const signUp = useNuvoraStore((s) => s.signUp);
  const signOut = useNuvoraStore((s) => s.signOut);
  const triggerCloudSync = useNuvoraStore((s) => s.triggerCloudSync);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'signin') {
        const err = await signIn(email.trim(), password);
        if (err) setError(err);
      } else {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const res = await signUp(email.trim(), password);
        if (res.error) setError(res.error);
        else if (res.needsVerification) {
          setInfo('Check your inbox to confirm your email, then sign in.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-white/[0.09] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Cloud className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {user ? 'Nuvora Cloud Account' : mode === 'signin' ? 'Sign in to Nuvora' : 'Create Nuvora Account'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Auto-backup PDFs, annotations & notes via Supabase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/[0.07]">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white font-semibold text-sm uppercase">
                {user.email.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{user.email}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-500 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Syncing with Supabase...'
                      : lastSyncedAt
                      ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
                      : 'Cloud backup active'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 bg-indigo-500/5 border border-indigo-500/15 rounded-xl p-3">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                Your PDFs, folders, annotations, bookmarks, and notes are protected by Row Level Security and synced privately to your account.
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => triggerCloudSync(false)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-white/[0.06] hover:bg-rose-500/15 hover:text-rose-400 text-zinc-700 dark:text-zinc-300 text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.06] text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-1.5 rounded-lg font-semibold transition-all ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-1.5 rounded-lg font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">Email address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] focus:border-indigo-500 outline-none text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.08] focus:border-indigo-500 outline-none text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-400">{error}</div>
            )}
            {info && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-400">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In & Sync' : 'Create Free Account'}
            </button>

            <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
              Offline-first by default. Sign in anytime to back up your entire library to Supabase.
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
