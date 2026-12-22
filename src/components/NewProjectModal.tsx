import { useState, type FormEvent } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { CORE_PROJECT_CATEGORIES, type CoreCategoryId } from '../config/requirementForms';
import { VALIDATION, type UserRole } from '../types';

interface NewProjectModalProps {
  role: UserRole;
  onClose: () => void;
  onCreate: (params: {
    title: string;
    description: string;
    websiteType: CoreCategoryId;
  }) => Promise<void>;
}

export function NewProjectModal({ role, onClose, onCreate }: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [websiteType, setWebsiteType] = useState<CoreCategoryId>('bakery');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a project title.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onCreate({ title: cleanTitle, description: description.trim(), websiteType });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D1B2A]/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-xl bg-white border border-white rounded-3xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        <div className="h-1 w-full bg-[#E9DFFF] shrink-0" />
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-[#FFF9F2] shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-violet-700">
              <Sparkles className="w-3.5 h-3.5" />
              New Website Project
            </div>
            <h2
              id="new-project-title"
              className="font-display text-2xl font-bold text-[#1D1B2A] mt-0.5"
            >
              Start a shared workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-[#55526B] hover:bg-slate-100 hover:text-[#1D1B2A] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          <div>
            <label
              htmlFor="project-title-input"
              className="block text-sm font-semibold text-[#1D1B2A] mb-1.5"
            >
              Project title
            </label>
            <input
              id="project-title-input"
              type="text"
              required
              autoFocus
              maxLength={VALIDATION.PROJECT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                websiteType === 'bakery'
                  ? 'e.g., Sunrise Bakery Website'
                  : websiteType === 'tailoring'
                    ? 'e.g., Meera Tailoring Studio'
                    : websiteType === 'ecommerce'
                      ? 'e.g., Bloom Online Store'
                      : 'e.g., My Business Website'
              }
              className="w-full px-4 py-3 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1D1B2A] placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
            <div className="mt-1 text-right text-[11px] font-mono text-[#55526B] tabular-nums">
              {title.length}/{VALIDATION.PROJECT_TITLE_MAX}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#1D1B2A] mb-2">
              Website category
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CORE_PROJECT_CATEGORIES.map((cat) => {
                const active = websiteType === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setWebsiteType(cat.id)}
                    className={`relative text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                      active
                        ? `${cat.accentBg} ${cat.accentBorder} ring-2 ring-[#5B3DF5]/20`
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#1D1B2A] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div className="font-display text-sm font-bold text-[#1D1B2A] pr-6">
                      {cat.label}
                    </div>
                    <p className="text-[11px] text-[#55526B] mt-0.5 leading-snug">
                      {cat.shortDesc}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[#55526B]">
              The matching requirements form will load automatically for your{' '}
              {role === 'client' ? 'project' : 'client'}.
            </p>
          </div>

          <div>
            <label
              htmlFor="project-desc-input"
              className="block text-sm font-semibold text-[#1D1B2A] mb-1.5"
            >
              Short description <span className="font-normal text-[#55526B]">(optional)</span>
            </label>
            <textarea
              id="project-desc-input"
              rows={2}
              maxLength={VALIDATION.PROJECT_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what this website is for and any initial context for your collaborator."
              className="w-full px-4 py-2.5 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1D1B2A] placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 resize-none"
            />
            <div className="mt-1 text-right text-[11px] font-mono text-[#55526B] tabular-nums">
              {description.length}/{VALIDATION.PROJECT_DESC_MAX}
            </div>
          </div>

          <div className="text-xs text-[#55526B] bg-gradient-to-r from-emerald-50/80 via-white to-violet-50/80 border border-slate-200/80 rounded-2xl px-4 py-3 leading-relaxed">
            You will be added as the{' '}
            <span
              className={`font-semibold ${role === 'client' ? 'text-emerald-700' : 'text-violet-700'}`}
            >
              {role}
            </span>
            . Next, generate a private 7-day single-use invite code or link to bring your{' '}
            <span className="font-semibold text-[#1D1B2A]">
              {role === 'client' ? 'freelancer' : 'client'}
            </span>{' '}
            into this workspace.
          </div>

          {error && (
            <div
              role="alert"
              className="text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3"
            >
              {error}
            </div>
          )}

          <div className="pt-1 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="btn-gradient-primary px-6 py-2.5 text-sm font-semibold text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
