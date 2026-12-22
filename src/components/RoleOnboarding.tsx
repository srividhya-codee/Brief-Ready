import { useState } from 'react';
import { ArrowRight, Check, Laptop, LogOut, Store } from 'lucide-react';
import type { UserRole } from '../types';

interface RoleOnboardingProps {
  userDisplayName: string;
  userEmail: string;
  onSelectRole: (role: UserRole) => Promise<void>;
  onSignOut: () => void;
}

export function RoleOnboarding({
  userDisplayName,
  userEmail,
  onSelectRole,
  onSignOut,
}: RoleOnboardingProps) {
  const [selected, setSelected] = useState<UserRole | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!selected) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSelectRole(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your choice. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-pastel-mesh flex flex-col justify-between p-6 sm:p-10 relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full bg-violet-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 -left-16 w-72 h-72 rounded-full bg-emerald-200/35 blur-3xl"
      />

      <header className="max-w-2xl w-full mx-auto flex items-center justify-between gap-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-base">
            B
          </div>
          <span className="font-display font-bold text-lg text-[#1E1B2E]">BriefReady</span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] hover:bg-white/80 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </header>

      <main className="max-w-2xl w-full mx-auto my-10 text-center relative z-10">
        <span className="inline-block text-xs font-semibold uppercase tracking-[0.14em] text-violet-700 bg-violet-100/80 px-3.5 py-1 rounded-full mb-3">
          Welcome aboard
        </span>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1E1B2E]">
          Hi, <span className="text-gradient-brand">{userDisplayName.split(' ')[0]}</span>
        </h1>
        <p className="mt-2.5 text-base sm:text-lg text-[#5C5872]">
          Who are you? Choose one role to open your dashboard.
        </p>

        <div className="mt-9 grid sm:grid-cols-2 gap-6">
          <button
            type="button"
            onClick={() => setSelected('client')}
            className={`card-saas card-saas-hover text-center rounded-3xl p-8 border-2 cursor-pointer relative overflow-hidden ${
              selected === 'client'
                ? 'border-emerald-500 ring-4 ring-emerald-100'
                : 'border-emerald-100 hover:border-emerald-300'
            }`}
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-400 to-teal-400 absolute top-0 left-0" />
            {selected === 'client' && (
              <div className="absolute top-4 right-4 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm">
                <Check className="w-4 h-4" />
              </div>
            )}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <Store className="w-8 h-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1E1B2E]">Client</h2>
            <p className="mt-1.5 text-sm font-medium text-emerald-700">I need a website</p>
            <p className="mt-2 text-xs text-[#5C5872] leading-relaxed">
              Start your project and invite a freelancer to plan together.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setSelected('freelancer')}
            className={`card-saas card-saas-hover text-center rounded-3xl p-8 border-2 cursor-pointer relative overflow-hidden ${
              selected === 'freelancer'
                ? 'border-violet-500 ring-4 ring-violet-100'
                : 'border-violet-100 hover:border-violet-300'
            }`}
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-violet-500 to-fuchsia-400 absolute top-0 left-0" />
            {selected === 'freelancer' && (
              <div className="absolute top-4 right-4 w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white flex items-center justify-center shadow-sm">
                <Check className="w-4 h-4" />
              </div>
            )}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700 flex items-center justify-center mx-auto mb-4 shadow-inner">
              <Laptop className="w-8 h-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1E1B2E]">Freelancer</h2>
            <p className="mt-1.5 text-sm font-medium text-violet-700">I build websites</p>
            <p className="mt-2 text-xs text-[#5C5872] leading-relaxed">
              Invite clients privately and approve who enters each project.
            </p>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-left shadow-sm"
          >
            {error}
          </div>
        )}

        <div className="mt-9 flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={!selected || submitting}
            onClick={handleConfirm}
            className="btn-gradient-primary w-full sm:w-auto min-w-[260px] inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl text-white text-base font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting
              ? 'Saving...'
              : selected
                ? `Continue as ${selected === 'client' ? 'Client' : 'Freelancer'}`
                : 'Pick Client or Freelancer'}
            {selected && !submitting && <ArrowRight className="w-4 h-4" />}
          </button>
          <p className="text-xs text-[#5C5872]">
            Signed in as <span className="font-medium text-[#1E1B2E]">{userEmail}</span> &middot;
            Cannot be changed later
          </p>
        </div>
      </main>

      <div />
    </div>
  );
}
