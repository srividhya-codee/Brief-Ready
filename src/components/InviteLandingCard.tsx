import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { getRequirementFormConfig } from '../config/requirementForms';
import type { InvitationDoc, UserProfile } from '../types';
import { lookupInvitationByCode, requestToJoinProject } from '../lib/briefService';
import { formatExpiryDate, formatRelativeDaysLeft } from '../lib/validation';

interface InviteLandingCardProps {
  inviteCode: string;
  profile: UserProfile;
  onDismiss: () => void;
  onOpenProject: (projectId: string) => void;
}

export function InviteLandingCard({
  inviteCode,
  profile,
  onDismiss,
  onOpenProject,
}: InviteLandingCardProps) {
  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<InvitationDoc | null>(null);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestedNow, setRequestedNow] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    lookupInvitationByCode(inviteCode)
      .then((res) => {
        if (!active) return;
        setInvitation(res.invitation);
        setExpired(res.expired);
        if (res.error) setError(res.error);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to check this invitation code.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [inviteCode]);

  const handleRequestJoin = async () => {
    if (!invitation) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestToJoinProject({ invitation, actor: profile });
      setRequestedNow(true);
      setInvitation((prev) =>
        prev
          ? {
              ...prev,
              status: 'requested',
              requestedByUid: profile.uid,
              requestedByName: profile.displayName,
              requestedByEmail: profile.email,
              requestedByRole: profile.role,
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send join request.');
    } finally {
      setSubmitting(false);
    }
  };

  const isCreator = invitation?.createdByUid === profile.uid;
  const isWrongRole = invitation ? invitation.targetRole !== profile.role : false;
  const requestedByMe = invitation?.requestedByUid === profile.uid;

  return (
    <div className="min-h-screen bg-pastel-mesh flex items-center justify-center p-6">
      <div className="max-w-lg w-full card-saas border border-white rounded-3xl overflow-hidden shadow-2xl">
        <div className="h-1 w-full bg-[#D9F0FF]" />
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-[#FFF9F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-sm">
              B
            </div>
            <span className="font-display font-bold text-[#1D1B2A]">BriefReady</span>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
            Private Invite
          </span>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-xs font-mono font-semibold text-violet-800 mb-6 bg-violet-50/70 border border-violet-200 rounded-xl px-4 py-2.5">
            <KeyRound className="w-4 h-4 text-violet-600 shrink-0" />
            <span className="truncate tracking-wider">{inviteCode}</span>
          </div>

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 text-violet-600 animate-spin mb-3" />
              <p className="text-sm text-[#55526B]">Verifying invitation code...</p>
            </div>
          ) : !invitation ? (
            <div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-100 to-orange-100 text-rose-600 flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h1 className="font-display text-2xl font-bold text-[#1D1B2A]">
                Invitation not found
              </h1>
              <p className="mt-2 text-sm text-[#55526B] leading-relaxed">
                {error ||
                  'This code does not match any active invitation. Ask the project creator to share a new link or code.'}
              </p>
              <button
                type="button"
                onClick={onDismiss}
                className="btn-gradient-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to dashboard
              </button>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">
                Invitation to collaborate
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A] mt-1">
                {invitation.projectTitle}
              </h1>
              {(() => {
                const cat = getRequirementFormConfig(invitation.websiteType);
                return (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center text-xs font-semibold px-3 py-1 rounded-full border ${cat.accentBg} ${cat.accentText} ${cat.accentBorder}`}
                    >
                      Category: {cat.label}
                    </span>
                    <span className="text-xs text-[#55526B]">{cat.tagline}</span>
                  </div>
                );
              })()}

              <dl className="mt-5 grid grid-cols-2 gap-4 py-4 px-4 rounded-2xl bg-slate-50/80 border border-slate-100 text-sm">
                <div>
                  <dt className="text-xs text-[#55526B]">Invited by</dt>
                  <dd className="font-semibold text-[#1D1B2A] mt-0.5">{invitation.createdByName}</dd>
                  <dd className="text-xs font-medium capitalize text-violet-700">
                    {invitation.createdByRole}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#55526B]">Role requested</dt>
                  <dd className="font-semibold text-[#1D1B2A] mt-0.5 capitalize">
                    {invitation.targetRole}
                  </dd>
                  <dd className="text-xs text-[#55526B] flex items-center gap-1 mt-0.5">
                    <Clock className="w-3.5 h-3.5 text-sky-500" />
                    {expired ? 'Expired' : formatRelativeDaysLeft(invitation.expiresAt)}
                  </dd>
                </div>
              </dl>

              {isCreator ? (
                <div className="mt-6 space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm text-emerald-950">
                    You created this project and invitation code. Share it with your{' '}
                    <span className="font-semibold">{invitation.targetRole}</span> to let them request access.
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProject(invitation.projectId)}
                      className="btn-gradient-mint px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                    >
                      Open project
                    </button>
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#55526B] hover:bg-slate-100 cursor-pointer"
                    >
                      Back to dashboard
                    </button>
                  </div>
                </div>
              ) : invitation.status === 'approved' && requestedByMe ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm text-emerald-950">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Access approved</div>
                      <p className="text-emerald-800/80 mt-0.5">
                        You are now a member of this shared workspace.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProject(invitation.projectId)}
                    className="btn-gradient-mint w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Enter project workspace
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (invitation.status === 'requested' && requestedByMe) || requestedNow ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-2xl p-4 text-sm text-orange-950">
                    <Clock className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Request sent — waiting for creator approval</div>
                      <p className="text-orange-900/80 mt-1 leading-relaxed">
                        {invitation.createdByName} can now review your verified account ({profile.email}) and approve your access. This project will appear on your dashboard as soon as they approve.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Go to dashboard
                  </button>
                </div>
              ) : invitation.status === 'revoked' ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800">
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      This invitation code was revoked by the project creator and can no longer be used.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Back to dashboard
                  </button>
                </div>
              ) : invitation.status === 'approved' ||
                invitation.status === 'requested' ||
                invitation.status === 'rejected' ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800">
                    <Lock className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      {invitation.status === 'rejected'
                        ? 'This join request was declined by the project creator. Ask them to generate a new invite if needed.'
                        : 'This single-use invite code has already been used. Ask the project creator to generate a fresh code if needed.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Back to dashboard
                  </button>
                </div>
              ) : expired ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-2xl p-4 text-sm text-orange-900">
                    <Clock className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      This invite code expired on {formatExpiryDate(invitation.expiresAt)}. Ask{' '}
                      {invitation.createdByName} to generate a new 7-day code.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Back to dashboard
                  </button>
                </div>
              ) : isWrongRole ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800">
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Role mismatch</div>
                      <p className="mt-1 leading-relaxed">
                        This invite is reserved for a{' '}
                        <span className="font-semibold">{invitation.targetRole}</span>, but you are signed in as a{' '}
                        <span className="font-semibold">{profile.role}</span>. Sign in with a{' '}
                        {invitation.targetRole} account to request access.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    Back to dashboard
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <p className="text-sm text-[#55526B] leading-relaxed">
                    Submitting a request shares your name (
                    <span className="text-[#1D1B2A] font-semibold">{profile.displayName}</span>) and verified email (
                    <span className="text-[#1D1B2A] font-semibold">{profile.email}</span>) with{' '}
                    {invitation.createdByName} so they can approve your access.
                  </p>
                  <p className="text-xs text-[#55526B]">
                    Single-use code &middot; Expires {formatExpiryDate(invitation.expiresAt)}
                  </p>

                  {error && (
                    <div
                      role="alert"
                      className="text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3"
                    >
                      {error}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleRequestJoin}
                      disabled={submitting}
                      className="btn-gradient-mint px-6 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {submitting ? 'Sending request...' : 'Request to join'}
                    </button>
                    <button
                      type="button"
                      onClick={onDismiss}
                      disabled={submitting}
                      className="px-4 py-3 rounded-xl text-sm font-medium text-[#55526B] hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
