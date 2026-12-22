import { useState, type FormEvent } from 'react';
import {
  Check,
  GitPullRequest,
  Lock,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { createChangeRequest, updateChangeRequest } from '../../lib/briefService';
import { formatTimestamp } from '../../lib/validation';
import type {
  ApprovalState,
  ChangeRequestDoc,
  ProjectDoc,
  RequirementDoc,
  ScopeAgreementDoc,
  UserProfile,
} from '../../types';

interface ChangeImpactPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  scopeAgreements: ScopeAgreementDoc[];
  requirements: RequirementDoc[];
  changeRequests: ChangeRequestDoc[];
}

function approvalBadge(state: ApprovalState) {
  if (state === 'approved') return 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]';
  if (state === 'rejected') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-[#FFF9F2] text-[#55526B] border-slate-200';
}

export function ChangeImpactPanel({
  project,
  profile,
  scopeAgreements,
  requirements,
  changeRequests,
}: ChangeImpactPanelProps) {
  const isClient = profile.role === 'client';
  const lockedScope = scopeAgreements.find((a) => a.status === 'locked') || null;

  const [title, setTitle] = useState('');
  const [originalReq, setOriginalReq] = useState('');
  const [requestedChange, setRequestedChange] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [effortDrafts, setEffortDrafts] = useState<Record<string, string>>({});
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !requestedChange.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await createChangeRequest({
        projectId: project.id,
        title,
        originalRequirement: originalReq,
        requestedChange,
        reason,
        actor: profile,
      });
      setTitle('');
      setOriginalReq('');
      setRequestedChange('');
      setReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit change request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (req: ChangeRequestDoc, approval?: ApprovalState) => {
    setBusyId(req.id);
    setError(null);
    try {
      await updateChangeRequest({
        projectId: project.id,
        request: req,
        approval,
        effortEstimate: effortDrafts[req.id] ?? req.effortEstimate,
        costImpact: costDrafts[req.id] ?? req.costImpact,
        freelancerNote: noteDrafts[req.id] ?? req.freelancerNote,
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update change request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Handover Summary */}
      <section className="card-saas border border-[#F7B9A6]/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8F3520]">
              Stage 8 · Handover &amp; Change Impact Tracker
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A] mt-0.5">
              Protect the agreed scope during development
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] mt-1 max-w-2xl">
              New ideas after approval are logged transparently with original scope, requested change, freelancer effort/cost estimates, and mutual approval. Nothing is auto-approved.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${
              lockedScope
                ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                : 'bg-[#FFF9F2] text-[#55526B] border-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {lockedScope ? `Baseline v${lockedScope.version} locked` : 'Scope not locked yet'}
          </span>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#DDF4E7]/45 border border-[#B2E3C7]/70 p-3.5">
            <div className="text-[#165A38] font-medium flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Project Members
            </div>
            <div className="font-bold text-[#1D1B2A] mt-1 truncate">
              {project.clientName || 'Client TBD'} &harr; {project.freelancerName || 'Freelancer TBD'}
            </div>
          </div>
          <div className="rounded-xl bg-[#D9F0FF]/45 border border-[#A7DCFF]/70 p-3.5">
            <div className="text-[#124F7A] font-medium">Agreed Requirements</div>
            <div className="font-bold text-[#1D1B2A] mt-1 tabular-nums">
              {
                requirements.filter(
                  (r) => r.clientApproval === 'approved' && r.freelancerApproval === 'approved'
                ).length
              }{' '}
              of {requirements.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#FFE0D6]/50 border border-[#F7B9A6]/70 p-3.5">
            <div className="text-[#8F3520] font-medium">Open Change Requests</div>
            <div className="font-bold text-[#1D1B2A] mt-1 tabular-nums">
              {changeRequests.filter((c) => c.status === 'pending').length}
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Submit new change request */}
      <section className="card-saas border border-slate-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#FFE0D6] text-[#8F3520] flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </div>
          <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
            Log a change request
          </h3>
        </div>

        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Change title (e.g., Add online gift card checkout)"
              className="px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8F3520]"
            />
            <input
              type="text"
              list="existing-reqs-list"
              value={originalReq}
              onChange={(e) => setOriginalReq(e.target.value)}
              placeholder="Original approved requirement (or leave blank if new)"
              className="px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8F3520]"
            />
            <datalist id="existing-reqs-list">
              {requirements.map((r) => (
                <option key={r.id} value={r.title} />
              ))}
            </datalist>
          </div>
          <textarea
            rows={2}
            required
            value={requestedChange}
            onChange={(e) => setRequestedChange(e.target.value)}
            placeholder="Describe the requested change clearly..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8F3520] resize-none"
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this change needed? (optional)"
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8F3520]"
            />
            <button
              type="submit"
              disabled={submitting || !title.trim() || !requestedChange.trim()}
              className="btn-gradient-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
            >
              <GitPullRequest className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </form>
      </section>

      {/* Change Requests Feed */}
      <section className="space-y-4">
        <h3 className="font-display font-bold text-lg text-[#1D1B2A] px-1">
          Change Impact Log ({changeRequests.length})
        </h3>
        {changeRequests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-[#FFF9F2] p-6 text-center text-sm text-[#55526B]">
            No post-approval change requests yet. Everything is currently aligned with your project scope.
          </div>
        ) : (
          changeRequests.map((req) => {
            const myApproval = isClient ? req.clientApproval : req.freelancerApproval;
            return (
              <article
                key={req.id}
                className="card-saas border border-slate-200 rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#FFF9F2] border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold text-base text-[#1D1B2A]">{req.title}</h4>
                    <p className="text-[11px] text-[#55526B]">
                      Requested by {req.requestedByName} ({req.requestedByRole}) &middot;{' '}
                      {formatTimestamp(req.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full border capitalize ${approvalBadge(req.status)}`}
                  >
                    {req.status}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                      <div className="font-bold text-[#55526B] uppercase tracking-wider text-[10px]">
                        Original Scope
                      </div>
                      <p className="text-[#1D1B2A] whitespace-pre-wrap">
                        {req.originalRequirement || 'New addition (not in original scope)'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FFE0D6]/35 border border-[#F7B9A6]/70 p-3.5 space-y-1">
                      <div className="font-bold text-[#8F3520] uppercase tracking-wider text-[10px]">
                        Requested Change
                      </div>
                      <p className="text-[#1D1B2A] whitespace-pre-wrap">{req.requestedChange}</p>
                    </div>
                  </div>

                  {req.reason && (
                    <p className="text-xs text-[#55526B]">
                      <strong className="text-[#1D1B2A]">Reason:</strong> {req.reason}
                    </p>
                  )}

                  {/* Freelancer Impact Estimates */}
                  <div className="rounded-xl bg-[#E9DFFF]/35 border border-[#CFC0F8]/80 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4B2E8A]">
                        Impact Estimate (labelled as estimate only)
                      </span>
                    </div>
                    {!isClient ? (
                      <div className="grid sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={effortDrafts[req.id] ?? req.effortEstimate}
                          onChange={(e) =>
                            setEffortDrafts((p) => ({ ...p, [req.id]: e.target.value }))
                          }
                          placeholder="Effort / time (e.g., +2 days)"
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={costDrafts[req.id] ?? req.costImpact}
                          onChange={(e) =>
                            setCostDrafts((p) => ({ ...p, [req.id]: e.target.value }))
                          }
                          placeholder="Est. cost impact (e.g., +$150)"
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={noteDrafts[req.id] ?? req.freelancerNote}
                          onChange={(e) =>
                            setNoteDrafts((p) => ({ ...p, [req.id]: e.target.value }))
                          }
                          placeholder="Freelancer note..."
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <div className="text-[#55526B]">Timeline / effort</div>
                          <div className="font-semibold text-[#1D1B2A]">
                            {req.effortEstimate || 'Pending freelancer estimate'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#55526B]">Estimated cost</div>
                          <div className="font-semibold text-[#1D1B2A]">
                            {req.costImpact || 'Pending freelancer estimate'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#55526B]">Freelancer note</div>
                          <div className="font-semibold text-[#1D1B2A]">
                            {req.freelancerNote || '—'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mutual Approvals */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full border font-semibold capitalize ${approvalBadge(req.clientApproval)}`}
                      >
                        Client: {req.clientApproval}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full border font-semibold capitalize ${approvalBadge(req.freelancerApproval)}`}
                      >
                        Freelancer: {req.freelancerApproval}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isClient && (
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleUpdate(req)}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-[#CFC0F8] text-[#4B2E8A] font-semibold hover:bg-[#E9DFFF]/50 cursor-pointer"
                        >
                          Save estimate
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleUpdate(req, 'approved')}
                        className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer ${
                          myApproval === 'approved'
                            ? 'bg-[#16794B] text-white'
                            : 'btn-gradient-mint text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleUpdate(req, 'rejected')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
