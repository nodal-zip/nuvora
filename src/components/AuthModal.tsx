import React, { useState } from 'react';
import { motion } from 'motion/react';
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

  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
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
          setInfo('Account created! Please check your email or sign in directly.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setOpen(false)}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#191917] border border-[#E6E3DC] dark:border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[#EAE7E0] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F7F6F2] dark:bg-white/[0.06] border border-[#E6E3DC] dark:border-white/[0.1] flex items-center justify-center text-[#C85A32]">
              <Cloud className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EF]">
                {user ? 'Nuvora Cloud Sync' : mode === 'signin' ? 'Welcome back' : 'Create your Nuvora account'}
              </h3>
              <p className="text-[11px] text-[#6B6760] dark:text-[#9A968E]">
                Private Supabase database & PDF storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-[#6B6760] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08]">
              <div className="w-10 h-10 rounded-full bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] flex items-center justify-center font-semibold text-sm uppercase">
                {user.email.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{user.email}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Syncing with Supabase...'
                      : lastSyncedAt
                      ? `Synced at ${new Date(lastSyncedAt).toLocaleTimeString()}`
                      : 'Cloud backup active'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-[#6B6760] dark:text-[#9A968E] bg-[#F7F6F2] dark:bg-white/[0.03] border border-[#E6E3DC] dark:border-white/[0.07] rounded-2xl p-3.5 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
              <span>
                Every PDF, folder, annotation, bookmark, and study note is isolated to your account using PostgreSQL Row Level Security.
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => triggerCloudSync(false)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#E6E3DC] dark:border-white/[0.1] hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.08] text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-2 rounded-lg font-semibold transition-all ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#262624] text-[#141413] dark:text-[#F4F3EF] shadow-xs'
                    : 'text-[#6B6760] dark:text-[#9A968E]'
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
                className={`py-2 rounded-lg font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#262624] text-[#141413] dark:text-[#F4F3EF] shadow-xs'
                    : 'text-[#6B6760] dark:text-[#9A968E]'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#6B6760] dark:text-[#9A968E] mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B6760] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.6} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.1] focus:border-[#C85A32] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B6760] dark:text-[#9A968E] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B6760] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.6} />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-[#F7F6F2] dark:bg-white/[0.04] border border-[#E6E3DC] dark:border-white/[0.1] focus:border-[#C85A32] outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-400">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#141413] dark:bg-[#F4F3EF] text-[#FAF9F6] dark:text-[#111110] text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? 'Connecting...' : mode === 'signin' ? 'Sign In & Sync Workspace' : 'Create Account & Sync'}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
