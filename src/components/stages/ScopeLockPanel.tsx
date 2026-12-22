import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileCheck2,
  History,
  Lock,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { getRequirementFormConfig } from '../../config/requirementForms';
import {
  approveScopeAgreement,
  createNewScopeVersion,
  saveScopeAgreement,
} from '../../lib/briefService';
import {
  buildFinalBriefText,
  downloadFinalBriefPdf,
  type FinalBriefExportData,
} from '../../lib/briefPdf';
import { formatTimestamp } from '../../lib/validation';
import type {
  ApprovalState,
  BriefIntelligenceResult,
  BriefRecordDoc,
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
  briefRecord?: BriefRecordDoc | null;
  incomingDraft?: BriefIntelligenceResult['projectBriefDraft'] | null;
  onClearIncomingDraft?: () => void;
}

const SCOPE_FIELDS = [
  { key: 'objectives', label: 'Project Objectives', placeholder: 'What should this project achieve for the business?' },
  { key: 'pages', label: 'Pages / Deliverables Breakdown', placeholder: 'e.g., Home, Menu / Services, About, Gallery, Contact' },
  { key: 'features', label: 'Features & Functionality', placeholder: 'e.g., Booking form, price table, online ordering' },
  { key: 'designPreferences', label: 'Design Preferences', placeholder: 'Colours, typography, saved references, and style mood' },
  { key: 'integrations', label: 'Required Integrations', placeholder: 'e.g., Payments, Google Maps, email alerts, Instagram' },
  { key: 'deliverables', label: 'Expected Deliverables', placeholder: 'e.g., Responsive website, basic SEO, launch handover' },
  { key: 'excludedFeatures', label: 'Excluded Features (Out of Scope)', placeholder: 'Clearly note what is NOT part of this version' },
  { key: 'additionalRequirements', label: 'Deadline, Content & Resources', placeholder: 'Content responsibilities, launch target, revision notes' },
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
  briefRecord = null,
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
  const [reopening, setReopening] = useState(false);
  const [showFinalBrief, setShowFinalBrief] = useState(true);
  const [copiedBrief, setCopiedBrief] = useState(false);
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
    const analyzedConfirmed = (briefRecord?.analysis?.requirements || [])
      .filter((r) => r.status === 'Confirmed')
      .map((r) => `- ${r.text}`);
    const agreedReqs = requirements
      .filter((r) => r.status !== 'excluded')
      .map((r) => `- ${r.title}${r.detail ? `: ${r.detail}` : ''}`);
    const combinedFeatures = [...new Set([...analyzedConfirmed, ...agreedReqs])].join('\n');

    const excludedReqs = requirements
      .filter((r) => r.status === 'excluded')
      .map((r) => `- ${r.title}`)
      .join('\n');
    const dnaConfig = designDnaItems.find((i) => i.kind === 'config');
    const favRefs = designDnaItems
      .filter((i) => i.kind === 'reference' && i.isFavorite)
      .map((r) => r.title)
      .join(', ');

    const deadlineNote = briefRecord?.deadline ? `Deadline: ${briefRecord.deadline}` : '';
    const resourceNote = briefRecord?.contentResources
      ? `Content & Resources: ${briefRecord.contentResources}`
      : '';

    setForm((prev) => ({
      ...prev,
      objectives:
        prev.objectives ||
        project.primaryGoal ||
        briefRecord?.originalRequest?.slice(0, 600) ||
        project.businessSummary ||
        project.description,
      features: combinedFeatures || prev.features,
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
      additionalRequirements:
        [deadlineNote, resourceNote].filter(Boolean).join('\n') || prev.additionalRequirements,
    }));
    setNotice('Pre-filled from your Living Brief, AI analysis, checklist, and Design DNA.');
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
      setNotice('Scope Agreement saved. Both client and freelancer must approve this version to mark it Final Scope Approved.');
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

  const handleReopenForChanges = async () => {
    if (!latest) return;
    setReopening(true);
    setError(null);
    setNotice(null);
    try {
      const nextV = await createNewScopeVersion({
        project,
        previous: latest,
        reason: `Requirements updated after v${latest.version} approval.`,
        actor: profile,
      });
      setNotice(`Version v${nextV} created. Previous approved version v${latest.version} stays preserved in Approval History. Both sides must approve v${nextV}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create a new version.');
    } finally {
      setReopening(false);
    }
  };

  const bothApproved =
    latest?.clientApproval === 'approved' && latest?.freelancerApproval === 'approved';
  const isLocked = Boolean(bothApproved && (latest?.status === 'locked' || project.scopeLocked));
  const myApproval = latest ? (isClient ? latest.clientApproval : latest.freelancerApproval) : 'pending';

  const exportData = useMemo<FinalBriefExportData>(() => {
    const confirmedFromAnalysis = (briefRecord?.analysis?.requirements || [])
      .filter((r) => r.status === 'Confirmed')
      .map((r) => r.text);
    const agreedFromChecklist = requirements
      .filter((r) => r.clientApproval === 'approved' && r.freelancerApproval === 'approved')
      .map((r) => `${r.title}${r.detail ? ` — ${r.detail}` : ''}`);
    const confirmedAll = [...new Set([...confirmedFromAnalysis, ...agreedFromChecklist])];

    const featureLines = form.features
      .split('\n')
      .map((l) => l.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);

    const openConflicts = (briefRecord?.conflicts || [])
      .filter((c) => c.status === 'open')
      .map((c) => `CONFLICT — ${c.topic}: "${c.originalValue}" vs "${c.newValue}"`);
    const unansweredQs = (briefRecord?.responses || [])
      .filter((r) => r.status !== 'submitted')
      .map((r) => `Open question: ${r.prompt}`);
    const stillUnclear = (briefRecord?.analysis?.requirements || [])
      .filter((r) => r.status !== 'Confirmed')
      .map((r) => `[${r.status}] ${r.text}`);

    const uploadCount = designDnaItems.filter((d) => d.kind === 'reference').length;
    const contentText = [
      briefRecord?.contentResources || '',
      uploadCount > 0 ? `${uploadCount} reference image(s) uploaded to the project workspace.` : '',
      form.additionalRequirements.includes('Content') ? form.additionalRequirements : '',
    ]
      .filter(Boolean)
      .join('\n');

    return {
      projectName: project.title,
      domain: briefRecord?.domain || 'Website',
      websiteCategoryLabel: getRequirementFormConfig(project.websiteType).label,
      scopeVersion: activeVersion,
      isFinalApproved: isLocked,
      originalRequest: briefRecord?.originalRequest || project.description || '',
      confirmedRequirements: confirmedAll,
      featuresAndFunctionality:
        featureLines.length > 0
          ? featureLines
          : requirements.filter((r) => r.status !== 'excluded').map((r) => r.title),
      designPreferences: form.designPreferences,
      contentAndResources: contentText,
      deadline: briefRecord?.deadline || 'To be confirmed',
      unresolvedItems: [...openConflicts, ...unansweredQs, ...stillUnclear],
      excludedFeatures: form.excludedFeatures,
      clientName: project.clientName || 'Client',
      clientApproval: latest?.clientApproval || 'pending',
      clientApprovedAt: latest?.clientApprovedAt ? formatTimestamp(latest.clientApprovedAt) : '',
      freelancerName: project.freelancerName || 'Freelancer',
      freelancerApproval: latest?.freelancerApproval || 'pending',
      freelancerApprovedAt: latest?.freelancerApprovedAt
        ? formatTimestamp(latest.freelancerApprovedAt)
        : '',
    };
  }, [activeVersion, briefRecord, designDnaItems, form, isLocked, latest, project, requirements]);

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildFinalBriefText(exportData));
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      setError('Clipboard copy was blocked by your browser. Use Download PDF instead.');
    }
  };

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
              Stage 7 · Mutual Approval &amp; Final Brief (v{activeVersion})
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A]">
              {isLocked ? 'Final Scope Approved' : 'Review & Approve Final Scope'}
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] mt-0.5">
              {isLocked
                ? 'Both client and freelancer have approved this version. Download the Final Brief PDF below or track changes in Stage 8.'
                : 'Both client and freelancer must approve separately. Any edit resets approvals so neither side is surprised.'}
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

      {/* Re-approval warning banner when reopened after v1 */}
      {!isLocked && activeVersion > 1 && (
        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-xl px-4 py-3">
          <strong>Re-approval required:</strong> Requirements changed after version v{activeVersion - 1} approval. Both client and freelancer must approve version v{activeVersion} before it becomes Final Scope Approved again.
        </div>
      )}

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
            Agreement Details (v{activeVersion})
          </h3>
          {!isLocked ? (
            <button
              type="button"
              onClick={handlePrefillFromProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] text-xs font-semibold hover:bg-[#DDD0FD] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Pre-fill from Living Brief &amp; Design DNA
            </button>
          ) : (
            <button
              type="button"
              disabled={reopening}
              onClick={() => void handleReopenForChanges()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {reopening ? 'Opening...' : `Requirements changed? Start v${activeVersion + 1}`}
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

      {/* Final Project Brief Generation: View, Copy & Download PDF */}
      <section className="card-saas border border-[#CFC0F8] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A]">
              {isLocked ? 'Final Project Brief (Approved)' : 'Final Project Brief Preview (Draft)'}
            </p>
            <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
              Structured Summary, Copy &amp; PDF Export
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowFinalBrief((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-[#1D1B2A] text-xs font-semibold cursor-pointer hover:bg-[#FFF9F2]"
            >
              <Eye className="w-3.5 h-3.5" />
              {showFinalBrief ? 'Hide preview' : 'View brief'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyBrief()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-xs font-semibold cursor-pointer"
            >
              {copiedBrief ? <Check className="w-3.5 h-3.5 text-[#16794B]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedBrief ? 'Copied' : 'Copy brief'}
            </button>
            <button
              type="button"
              onClick={() => downloadFinalBriefPdf(exportData)}
              className="btn-gradient-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>

        {showFinalBrief && (
          <div className="rounded-xl border border-slate-200 bg-[#FFF9F2]/60 p-5 space-y-4 text-xs">
            <div className="grid sm:grid-cols-3 gap-3 pb-3 border-b border-slate-200/80">
              <div>
                <div className="text-[#55526B] font-medium">Project Name</div>
                <div className="font-bold text-[#1D1B2A] text-sm mt-0.5">{exportData.projectName}</div>
              </div>
              <div>
                <div className="text-[#55526B] font-medium">Domain</div>
                <div className="font-bold text-[#1D1B2A] text-sm mt-0.5">
                  {exportData.domain} ({exportData.websiteCategoryLabel})
                </div>
              </div>
              <div>
                <div className="text-[#55526B] font-medium">Deadline</div>
                <div className="font-bold text-[#1D1B2A] text-sm mt-0.5">{exportData.deadline}</div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="font-bold text-[#1D1B2A]">Original Client Request</div>
                <p className="text-[#55526B] whitespace-pre-wrap">
                  {exportData.originalRequest || 'Not recorded yet.'}
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#165A38]">Confirmed Requirements</div>
                {exportData.confirmedRequirements.length === 0 ? (
                  <p className="text-[#55526B]">None confirmed yet.</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5 text-[#1D1B2A]">
                    {exportData.confirmedRequirements.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#124F7A]">Features &amp; Functionality</div>
                {exportData.featuresAndFunctionality.length === 0 ? (
                  <p className="text-[#55526B]">Not specified yet.</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5 text-[#1D1B2A]">
                    {exportData.featuresAndFunctionality.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#4B2E8A]">Design Preferences</div>
                <p className="text-[#55526B] whitespace-pre-wrap">
                  {exportData.designPreferences || 'Not specified yet.'}
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#1D1B2A]">Content &amp; Resources</div>
                <p className="text-[#55526B] whitespace-pre-wrap">
                  {exportData.contentAndResources || 'Not specified yet.'}
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#8F3520]">Unresolved Items &amp; Conflicts</div>
                {exportData.unresolvedItems.length === 0 ? (
                  <p className="text-[#165A38] font-medium">All items clarified and resolved.</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5 text-[#8F3520]">
                    {exportData.unresolvedItems.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/80">
              <div className="rounded-lg bg-white border border-slate-200 p-3">
                <div className="text-[10px] font-semibold uppercase text-[#55526B]">Client Approval</div>
                <div className="font-bold text-[#1D1B2A] mt-0.5 capitalize">
                  {exportData.clientName}: {exportData.clientApproval}
                </div>
                {exportData.clientApprovedAt && (
                  <div className="text-[10px] text-[#55526B] mt-0.5">{exportData.clientApprovedAt}</div>
                )}
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-3">
                <div className="text-[10px] font-semibold uppercase text-[#55526B]">Freelancer Approval</div>
                <div className="font-bold text-[#1D1B2A] mt-0.5 capitalize">
                  {exportData.freelancerName}: {exportData.freelancerApproval}
                </div>
                {exportData.freelancerApprovedAt && (
                  <div className="text-[10px] text-[#55526B] mt-0.5">{exportData.freelancerApprovedAt}</div>
                )}
              </div>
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

