import { useState, type FormEvent } from 'react';
import { Sparkles, X } from 'lucide-react';
import { VALIDATION, type UserRole } from '../types';

interface NewProjectModalProps {
  role: UserRole;
  onClose: () => void;
  onCreate: (params: { title: string; description: string }) => Promise<void>;
}

export function NewProjectModal({ role, onClose, onCreate }: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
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
      await onCreate({ title: cleanTitle, description: description.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B2E]/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-lg bg-white border border-white rounded-3xl overflow-hidden shadow-2xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-orange-400" />
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-gradient-to-r from-violet-50/60 via-white to-pink-50/50">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-violet-700">
              <Sparkles className="w-3.5 h-3.5" />
              New Website Project
            </div>
            <h2
              id="new-project-title"
              className="font-display text-2xl font-bold text-[#1E1B2E] mt-0.5"
            >
              Start a shared workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-[#5C5872] hover:bg-slate-100 hover:text-[#1E1B2E] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="project-title-input"
              className="block text-sm font-semibold text-[#1E1B2E] mb-1.5"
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
              placeholder="e.g., Sunrise Bakery Website"
              className="w-full px-4 py-3 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1E1B2E] placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
            />
            <div className="mt-1 text-right text-[11px] font-mono text-[#5C5872] tabular-nums">
              {title.length}/{VALIDATION.PROJECT_TITLE_MAX}
            </div>
          </div>

          <div>
            <label
              htmlFor="project-desc-input"
              className="block text-sm font-semibold text-[#1E1B2E] mb-1.5"
            >
              Short description <span className="font-normal text-[#5C5872]">(optional)</span>
            </label>
            <textarea
              id="project-desc-input"
              rows={3}
              maxLength={VALIDATION.PROJECT_DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what this website is for and any initial context for your collaborator."
              className="w-full px-4 py-3 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1E1B2E] placeholder:text-slate-400 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 resize-none"
            />
            <div className="mt-1 text-right text-[11px] font-mono text-[#5C5872] tabular-nums">
              {description.length}/{VALIDATION.PROJECT_DESC_MAX}
            </div>
          </div>

          <div className="text-xs text-[#5C5872] bg-gradient-to-r from-emerald-50/80 via-white to-violet-50/80 border border-slate-200/80 rounded-2xl px-4 py-3 leading-relaxed">
            You will be added as the{' '}
            <span
              className={`font-semibold ${role === 'client' ? 'text-emerald-700' : 'text-violet-700'}`}
            >
              {role}
            </span>
            . Next, generate a private 7-day single-use invite code or link to bring your{' '}
            <span className="font-semibold text-[#1E1B2E]">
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
              className="px-4 py-2.5 text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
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
