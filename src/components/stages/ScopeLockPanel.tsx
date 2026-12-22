import { useEffect, useState } from 'react';
import {
  Check,
  FileCheck2,
  History,
  Lock,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { approveScopeAgreement, saveScopeAgreement } from '../../lib/briefService';
import { formatTimestamp } from '../../lib/validation';
import type {
  ApprovalState,
  BriefIntelligenceResult,
  DesignDnaItemDoc,
  ProjectDoc,
  RequirementDoc,
  ScopeAgreementDoc,
  UserProfile,
} from '../../types';

interface ScopeLockPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  scopeAgreements: ScopeAgreementDoc[];
  requirements: RequirementDoc[];
  designDnaItems: DesignDnaItemDoc[];
  incomingDraft?: BriefIntelligenceResult['projectBriefDraft'] | null;
  onClearIncomingDraft?: () => void;
}

const SCOPE_FIELDS = [
  { key: 'objectives', label: 'Project Objectives', placeholder: 'What should this website achieve for the business?' },
  { key: 'pages', label: 'Website Pages', placeholder: 'e.g., Home, Menu / Services, About, Gallery, Contact' },
  { key: 'features', label: 'Included Features', placeholder: 'e.g., Booking form, price table, WhatsApp button' },
  { key: 'designPreferences', label: 'Design Preferences', placeholder: 'Colours, typography, saved references, and style mood' },
  { key: 'integrations', label: 'Required Integrations', placeholder: 'e.g., Payments, Google Maps, email alerts, Instagram' },
  { key: 'deliverables', label: 'Expected Deliverables', placeholder: 'e.g., Responsive website, basic SEO, launch handover' },
  { key: 'excludedFeatures', label: 'Excluded Features (Out of Scope)', placeholder: 'Clearly note what is NOT part of this version' },
  { key: 'additionalRequirements', label: 'Additional Requirements & Timeline', placeholder: 'Content responsibilities, launch target, revision notes' },
] as const;

type ScopeFieldKey = (typeof SCOPE_FIELDS)[number]['key'];
type ScopeFormState = Record<ScopeFieldKey, string>;

const EMPTY_FORM: ScopeFormState = {
  objectives: '',
  pages: '',
  features: '',
  designPreferences: '',
  integrations: '',
  deliverables: '',
  excludedFeatures: '',
  additionalRequirements: '',
};

function statusBadge(state: ApprovalState) {
  if (state === 'approved') return 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]';
  if (state === 'rejected') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-[#FFF9F2] text-[#55526B] border-slate-200';
}

export function ScopeLockPanel({
  project,
  profile,
  scopeAgreements,
  requirements,
  designDnaItems,
  incomingDraft,
  onClearIncomingDraft,
}: ScopeLockPanelProps) {
  const isClient = profile.role === 'client';
  const sortedAgreements = [...scopeAgreements].sort((a, b) => b.version - a.version);
  const latest = sortedAgreements[0] || null;
  const activeVersion = latest ? latest.version : 1;

  const [form, setForm] = useState<ScopeFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (incomingDraft) {
      setForm({
        objectives: incomingDraft.objectives || '',
        pages: incomingDraft.pages || '',
        features: incomingDraft.features || '',
        designPreferences: incomingDraft.designPreferences || '',
        integrations: incomingDraft.integrations || '',
        deliverables: incomingDraft.deliverables || '',
        excludedFeatures: incomingDraft.excludedFeatures || '',
        additionalRequirements: form.additionalRequirements || '',
      });
      setNotice('AI brief draft copied below. Review, adjust anything, then save for mutual approval.');
      onClearIncomingDraft?.();
      return;
    }

    if (latest) {
      setForm({
        objectives: latest.objectives,
        pages: latest.pages,
        features: latest.features,
        designPreferences: latest.designPreferences,
        integrations: latest.integrations,
        deliverables: latest.deliverables,
        excludedFeatures: latest.excludedFeatures,
        additionalRequirements: latest.additionalRequirements,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.id, latest?.updatedAt, incomingDraft]);

  const handlePrefillFromProject = () => {
    const agreedReqs = requirements
      .filter((r) => r.status !== 'excluded')
      .map((r) => `- ${r.title}${r.detail ? `: ${r.detail}` : ''}`)
      .join('\n');
    const excludedReqs = requirements
      .filter((r) => r.status === 'excluded')
      .map((r) => `- ${r.title}`)
      .join('\n');
    const dnaConfig = designDnaItems.find((i) => i.kind === 'config');
    const favRefs = designDnaItems
      .filter((i) => i.kind === 'reference' && i.isFavorite)
      .map((r) => r.title)
      .join(', ');

    setForm((prev) => ({
      ...prev,
      objectives: prev.objectives || project.primaryGoal || project.businessSummary || project.description,
      features: agreedReqs || prev.features,
      designPreferences:
        [
          dnaConfig?.typographyStyle ? `Typography: ${dnaConfig.typographyStyle}` : '',
          dnaConfig?.savedLayout ? `Layout: ${dnaConfig.savedLayout}` : '',
          dnaConfig?.paletteColors?.length ? `Colours: ${dnaConfig.paletteColors.join(', ')}` : '',
          favRefs ? `Favourite references: ${favRefs}` : '',
        ]
          .filter(Boolean)
          .join('\n') || prev.designPreferences,
      excludedFeatures: excludedReqs || prev.excludedFeatures,
    }));
    setNotice('Pre-filled from your project details, Design DNA, and requirements checklist.');
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveScopeAgreement({
        projectId: project.id,
        version: activeVersion,
        fields: form,
        exists: Boolean(latest),
        actor: profile,
      });
      setNotice('Scope Agreement saved. Both client and freelancer must approve this version to lock it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save Scope Agreement.');
    } finally {
      setSaving(false);
    }
  };

  const handleApproval = async (approval: ApprovalState) => {
    if (!latest) {
      setError('Save the Scope Agreement first before recording your approval.');
      return;
    }
    setApproving(true);
    setError(null);
    setNotice(null);
    try {
      await approveScopeAgreement({
        project,
        agreement: latest,
        approval,
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record your approval.');
    } finally {
      setApproving(false);
    }
  };

  const isLocked = latest?.status === 'locked' || project.scopeLocked;
  const myApproval = latest ? (isClient ? latest.clientApproval : latest.freelancerApproval) : 'pending';

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <section
        className={`card-saas rounded-2xl p-5 sm:p-6 border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          isLocked
            ? 'border-[#16794B]/40 bg-gradient-to-r from-[#DDF4E7]/65 via-white to-[#D9F0FF]/45'
            : 'border-[#B2E3C7]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isLocked ? 'bg-[#16794B] text-white' : 'bg-[#DDF4E7] text-[#165A38]'
            }`}
          >
            {isLocked ? <Lock className="w-5 h-5" /> : <FileCheck2 className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#165A38]">
              Stage 7 · Scope Lock Agreement (v{activeVersion})
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A]">
              {isLocked ? 'Scope Locked & Mutually Approved' : 'Review & Approve Final Scope'}
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] mt-0.5">
              {isLocked
                ? 'Both sides signed off. Any new requests should now be tracked in Stage 8 Change Impact Tracker.'
                : 'Editing any field resets both approvals so neither party is surprised by a hidden change.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border capitalize ${statusBadge(latest?.clientApproval || 'pending')}`}
          >
            Client: {latest?.clientApproval || 'pending'}
          </span>
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border capitalize ${statusBadge(latest?.freelancerApproval || 'pending')}`}
          >
            Freelancer: {latest?.freelancerApproval || 'pending'}
          </span>
        </div>
      </section>

      {error && (
        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
          {error}
        </div>
      )}
      {notice && (
        <div className="text-xs text-[#165A38] bg-[#DDF4E7]/70 border border-[#B2E3C7] rounded-xl px-4 py-3">
          {notice}
        </div>
      )}

      {/* Structured 8-Field Agreement */}
      <section className="card-saas border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
            Agreement Details
          </h3>
          {!isLocked && (
            <button
              type="button"
              onClick={handlePrefillFromProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] text-xs font-semibold hover:bg-[#DDD0FD] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Pre-fill from checklist &amp; Design DNA
            </button>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {SCOPE_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1D1B2A]">{field.label}</label>
              <textarea
                rows={4}
                disabled={isLocked}
                value={form[field.key]}
                onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                placeholder={field.placeholder}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] disabled:bg-slate-50 disabled:text-[#55526B] resize-y"
              />
            </div>
          ))}
        </div>

        {!isLocked && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="btn-gradient-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving draft...' : latest ? 'Save changes (resets approvals)' : 'Save Scope Agreement v1'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={approving || !latest}
                onClick={() => handleApproval('approved')}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${
                  myApproval === 'approved'
                    ? 'bg-[#16794B] text-white'
                    : 'btn-gradient-mint text-white'
                }`}
              >
                <Check className="w-4 h-4" />
                {myApproval === 'approved' ? 'You approved' : `Approve as ${profile.role}`}
              </button>
              <button
                type="button"
                disabled={approving || !latest}
                onClick={() => handleApproval('rejected')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-sm font-semibold hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Request edits
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Approval History */}
      <section className="card-saas border border-slate-200/80 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#4B2E8A]" />
          <h3 className="font-display font-bold text-base text-[#1D1B2A]">Approval History</h3>
        </div>
        {sortedAgreements.length === 0 ? (
          <p className="text-xs text-[#55526B]">No Scope Agreement versions saved yet.</p>
        ) : (
          <div className="space-y-2.5">
            {sortedAgreements.map((ag) => (
              <div
                key={ag.id}
                className="rounded-xl bg-[#FFF9F2] border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#1D1B2A]">Version v{ag.version}</span>
                  <span className="ml-2 text-[#55526B] capitalize">({ag.status})</span>
                  <div className="text-[11px] text-[#55526B] mt-0.5">
                    Updated {formatTimestamp(ag.updatedAt)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="text-[11px] text-[#55526B]">
                    Client: <strong className="capitalize">{ag.clientApproval}</strong>
                    {ag.clientApprovedAt ? ` (${formatTimestamp(ag.clientApprovedAt)})` : ''}
                  </span>
                  <span className="text-[11px] text-[#55526B]">
                    Freelancer: <strong className="capitalize">{ag.freelancerApproval}</strong>
                    {ag.freelancerApprovedAt ? ` (${formatTimestamp(ag.freelancerApprovedAt)})` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
