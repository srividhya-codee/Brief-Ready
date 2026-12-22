import { useEffect, useState, type FormEvent } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  FolderKanban,
  FolderPlus,
  GitPullRequest,
  KeyRound,
  LogOut,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { PROJECT_STAGES } from '../config/websiteTypes';
import { getRequirementFormConfig } from '../config/requirementForms';
import type {
  ChangeRequestDoc,
  FeedbackPinDoc,
  InvitationDoc,
  MessageDoc,
  ProjectDoc,
  ScopeAgreementDoc,
  UserProfile,
} from '../types';
import { lookupInvitationByCode, requestToJoinProject } from '../lib/briefService';
import {
  formatExpiryDate,
  formatRelativeDaysLeft,
  formatTimestamp,
  getTimestampMillis,
  isInviteExpired,
} from '../lib/validation';

interface DashboardProps {
  profile: UserProfile;
  projects: ProjectDoc[];
  projectsLoading: boolean;
  projectsError: string | null;
  incomingJoinRequests: InvitationDoc[];
  outgoingJoinRequests: InvitationDoc[];
  onOpenNewProject: () => void;
  onStartVisualBrief?: () => void;
  hasSavedDraft?: boolean;
  onSelectProject: (projectId: string) => void;
  onApproveRequest: (invitation: InvitationDoc) => Promise<void>;
  onDeclineRequest: (invitation: InvitationDoc) => Promise<void>;
  onSignOut: () => void;
}

interface ProjectLiveStats {
  openPins: number;
  pendingScopes: number;
  changes: ChangeRequestDoc[];
  latestMessage: MessageDoc | null;
}

export function Dashboard({
  profile,
  projects,
  projectsLoading,
  projectsError,
  incomingJoinRequests,
  outgoingJoinRequests,
  onOpenNewProject,
  onStartVisualBrief,
  hasSavedDraft = false,
  onSelectProject,
  onApproveRequest,
  onDeclineRequest,
  onSignOut,
}: DashboardProps) {
  const [codeInput, setCodeInput] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [previewInvite, setPreviewInvite] = useState<InvitationDoc | null>(null);
  const [previewExpired, setPreviewExpired] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState<string | null>(null);

  const [decisionBusyCode, setDecisionBusyCode] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const [statsByProject, setStatsByProject] = useState<Record<string, ProjectLiveStats>>({});

  const isClient = profile.role === 'client';
  const partnerRoleLabel = isClient ? 'freelancer' : 'client';

  // Live per-project insights (strictly member-scoped, no cross-tenant queries)
  useEffect(() => {
    if (projects.length === 0) {
      setStatsByProject({});
      return;
    }

    const unsubs: Array<() => void> = [];
    const activeIds = new Set(projects.map((p) => p.id));

    setStatsByProject((prev) => {
      const next: Record<string, ProjectLiveStats> = {};
      for (const id of Object.keys(prev)) {
        if (activeIds.has(id)) next[id] = prev[id];
      }
      return next;
    });

    for (const p of projects) {
      const pid = p.id;
      const patch = (partial: Partial<ProjectLiveStats>) => {
        setStatsByProject((prev) => ({
          ...prev,
          [pid]: {
            openPins: prev[pid]?.openPins ?? 0,
            pendingScopes: prev[pid]?.pendingScopes ?? 0,
            changes: prev[pid]?.changes ?? [],
            latestMessage: prev[pid]?.latestMessage ?? null,
            ...partial,
          },
        }));
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects', pid, 'feedbackPins')),
          (snap) => {
            const pins = snap.docs.map((d) => d.data() as FeedbackPinDoc);
            patch({ openPins: pins.filter((pin) => pin.status === 'pending').length });
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects', pid, 'scopeAgreements')),
          (snap) => {
            const scopes = snap.docs.map((d) => d.data() as ScopeAgreementDoc);
            patch({
              pendingScopes: scopes.filter(
                (s) =>
                  s.status !== 'locked' &&
                  (isClient ? s.clientApproval === 'pending' : s.freelancerApproval === 'pending')
              ).length,
            });
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects', pid, 'changeRequests')),
          (snap) => {
            const changes = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ChangeRequestDoc, 'id'>),
            }));
            changes.sort(
              (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
            );
            patch({ changes });
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects', pid, 'messages')),
          (snap) => {
            const msgs = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MessageDoc, 'id'>),
            }));
            msgs.sort(
              (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
            );
            patch({ latestMessage: msgs[0] || null });
          },
          () => {}
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [projects, isClient]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setRequestSuccess(null);
    setPreviewInvite(null);
    setLookupBusy(true);
    try {
      const res = await lookupInvitationByCode(codeInput);
      if (res.error) {
        setLookupError(res.error);
      } else if (res.invitation) {
        setPreviewInvite(res.invitation);
        setPreviewExpired(res.expired);
        setCodeInput(res.normalizedCode);
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not check invite code.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSendJoinRequest = async () => {
    if (!previewInvite) return;
    setRequestBusy(true);
    setLookupError(null);
    try {
      await requestToJoinProject({ invitation: previewInvite, actor: profile });
      setRequestSuccess(
        `Join request sent to ${previewInvite.createdByName} for "${previewInvite.projectTitle}". Waiting for their approval.`
      );
      setPreviewInvite(null);
      setCodeInput('');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Could not submit join request.');
    } finally {
      setRequestBusy(false);
    }
  };

  const handleApprove = async (inv: InvitationDoc) => {
    setDecisionBusyCode(inv.code);
    setDecisionError(null);
    try {
      await onApproveRequest(inv);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Failed to approve request.');
    } finally {
      setDecisionBusyCode(null);
    }
  };

  const handleDecline = async (inv: InvitationDoc) => {
    setDecisionBusyCode(inv.code);
    setDecisionError(null);
    try {
      await onDeclineRequest(inv);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Failed to decline request.');
    } finally {
      setDecisionBusyCode(null);
    }
  };

  const totalOpenPins = Object.values(statsByProject).reduce((sum, s) => sum + s.openPins, 0);
  const totalPendingScopes = Object.values(statsByProject).reduce(
    (sum, s) => sum + s.pendingScopes,
    0
  );
  const allChangeRequests = projects
    .flatMap((p) =>
      (statsByProject[p.id]?.changes || []).map((c) => ({ ...c, projectTitle: p.title }))
    )
    .sort((a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0));
  const pendingChangesCount = allChangeRequests.filter((c) => c.status === 'pending').length;

  const recentConversations = projects
    .map((p) => ({
      project: p,
      message: statsByProject[p.id]?.latestMessage || null,
    }))
    .filter((item): item is { project: ProjectDoc; message: MessageDoc } => Boolean(item.message))
    .sort(
      (a, b) =>
        (getTimestampMillis(b.message.createdAt) || 0) -
        (getTimestampMillis(a.message.createdAt) || 0)
    );

  const pendingApprovalsTotal =
    incomingJoinRequests.length + totalPendingScopes + pendingChangesCount;

  return (
    <div className="min-h-screen bg-dashboard-mesh flex flex-col">
      {/* Sticky SaaS Navbar */}
      <header className="bg-white/85 backdrop-blur-md border-b border-slate-200/70 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-base shrink-0">
              B
            </div>
            <span className="font-display font-bold text-lg text-[#1D1B2A]">BriefReady</span>
            <span className="hidden sm:inline-block text-slate-300">/</span>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                isClient
                  ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                  : 'bg-[#E9DFFF] text-[#4B2E8A] border-[#CFC0F8]'
              }`}
            >
              {isClient ? 'Client Studio' : 'Freelancer Studio'}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  className={`w-9 h-9 rounded-full object-cover shrink-0 ring-2 ${
                    isClient ? 'ring-[#B2E3C7]' : 'ring-[#CFC0F8]'
                  }`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 text-white ${
                    isClient ? 'bg-[#16794B]' : 'bg-[#5B3DF5]'
                  }`}
                >
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-right min-w-0">
                <div className="text-sm font-semibold text-[#1D1B2A] leading-none truncate">
                  {profile.displayName}
                </div>
                <div className="text-[11px] text-[#55526B] mt-0.5 truncate">{profile.email}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] hover:bg-[#FFF9F2] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-7 flex-1">
        {/* Greeting Header */}
        <section className="card-saas border border-slate-200/70 rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] px-3 py-1 rounded-full mb-2.5 ${
                isClient ? 'bg-[#DDF4E7] text-[#165A38]' : 'bg-[#E9DFFF] text-[#4B2E8A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isClient ? 'Client Dashboard' : 'Freelancer Dashboard'}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1D1B2A]">
              Your website projects
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-[#55526B] max-w-xl leading-relaxed">
              Plan requirements visually, review design options, lock scope together, and track every change clearly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onStartVisualBrief && (
              <button
                type="button"
                onClick={onStartVisualBrief}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#DDF4E7] hover:bg-[#CDEEDB] border border-[#B2E3C7] text-[#165A38] text-sm font-semibold cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {hasSavedDraft ? 'Finish draft brief' : 'Start visual brief'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewProject}
              className="btn-gradient-primary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New project
            </button>
          </div>
        </section>

        {hasSavedDraft && onStartVisualBrief && (
          <section className="card-saas border border-[#B2E3C7] bg-[#DDF4E7]/40 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#1D1B2A]">
                  You have an unsaved visual project brief on this device
                </div>
                <div className="text-xs text-[#55526B]">
                  Review and save it to your private workspace to generate an invite code.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onStartVisualBrief}
              className="btn-gradient-mint inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Open draft brief
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>
        )}

        {/* Live KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 bg-gradient-to-br from-white to-[#E9DFFF]/35">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4B2E8A]">
                Active Projects
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center">
                <FolderKanban className="w-4 h-4" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold text-[#1D1B2A] mt-2 tabular-nums">
              {projectsLoading ? '—' : projects.length}
            </div>
            <div className="text-xs text-[#55526B] mt-1">
              {projects.filter((p) => p.memberUids.length === 2).length} with both members
            </div>
          </div>

          <div className="card-saas border border-[#F7B9A6]/80 rounded-2xl p-5 bg-gradient-to-br from-white to-[#FFE0D6]/35">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8F3520]">
                Pending Approvals
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#FFE0D6] text-[#8F3520] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold text-[#8F3520] mt-2 tabular-nums">
              {projectsLoading ? '—' : pendingApprovalsTotal}
            </div>
            <div className="text-xs text-[#55526B] mt-1">
              {incomingJoinRequests.length} join &middot; {totalPendingScopes} scope &middot; {pendingChangesCount} change
            </div>
          </div>

          <div className="card-saas border border-[#A7DCFF]/80 rounded-2xl p-5 bg-gradient-to-br from-white to-[#D9F0FF]/35">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#124F7A]">
                Unresolved Pins
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold text-[#124F7A] mt-2 tabular-nums">
              {projectsLoading ? '—' : totalOpenPins}
            </div>
            <div className="text-xs text-[#55526B] mt-1">Feedback pins needing review</div>
          </div>

          <div className="card-saas border border-[#B2E3C7]/80 rounded-2xl p-5 bg-gradient-to-br from-white to-[#DDF4E7]/35">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#165A38]">
                Change Requests
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center">
                <GitPullRequest className="w-4 h-4" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold text-[#165A38] mt-2 tabular-nums">
              {projectsLoading ? '—' : allChangeRequests.length}
            </div>
            <div className="text-xs text-[#55526B] mt-1">
              {pendingChangesCount} awaiting mutual sign-off
            </div>
          </div>
        </section>

        {/* Incoming Join Requests */}
        {incomingJoinRequests.length > 0 && (
          <section className="card-saas border border-[#F7B9A6] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#FFE0D6]/50 border-b border-[#F7B9A6]/70 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1D1B2A]">
                  Join requests awaiting your approval
                </h2>
                <p className="text-xs text-[#55526B] mt-0.5">
                  Review each verified Google account before granting access to your project.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#8F3520] bg-white border border-[#F7B9A6] px-3 py-1 rounded-full tabular-nums shrink-0">
                {incomingJoinRequests.length} pending
              </span>
            </div>

            {decisionError && (
              <div
                role="alert"
                className="mx-6 mt-4 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3"
              >
                {decisionError}
              </div>
            )}

            <div className="divide-y divide-[#F7B9A6]/40">
              {incomingJoinRequests.map((inv) => {
                const expired = isInviteExpired(inv.expiresAt);
                const busy = decisionBusyCode === inv.code;
                return (
                  <div
                    key={inv.code}
                    className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#8F3520] text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {(inv.requestedByName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#1D1B2A]">{inv.requestedByName}</span>
                          <span className="text-xs text-[#55526B]">{inv.requestedByEmail}</span>
                          <span className="text-[11px] font-semibold uppercase tracking-wider bg-[#E9DFFF] text-[#4B2E8A] px-2 py-0.5 rounded-full">
                            {inv.requestedByRole}
                          </span>
                        </div>
                        <div className="text-sm text-[#55526B]">
                          Requesting to join{' '}
                          <span className="font-semibold text-[#1D1B2A]">{inv.projectTitle}</span>{' '}
                          using{' '}
                          <span className="font-mono text-xs bg-[#FFF9F2] border border-slate-200 px-1.5 py-0.5 rounded text-[#1D1B2A]">
                            {inv.code}
                          </span>
                        </div>
                        <div className="text-xs text-[#55526B] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#8F3520]" />
                          {expired
                            ? `Invitation expired ${formatExpiryDate(inv.expiresAt)}`
                            : `Expires ${formatExpiryDate(inv.expiresAt)}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecline(inv)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busy || expired}
                        onClick={() => handleApprove(inv)}
                        className="btn-gradient-mint inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        {busy ? 'Saving...' : 'Approve'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Main 2-column grid */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Projects list */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-xl font-bold text-[#1D1B2A]">
                Projects you belong to
              </h2>
              <span className="text-xs font-medium text-[#55526B] bg-white border border-slate-200 px-2.5 py-1 rounded-full">
                Private member access
              </span>
            </div>

            {projectsError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm text-rose-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{projectsError}</span>
              </div>
            )}

            {projectsLoading ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="card-saas border border-slate-100 rounded-2xl p-6 animate-pulse space-y-3"
                  >
                    <div className="h-5 w-1/2 bg-[#E9DFFF] rounded-lg" />
                    <div className="h-4 w-3/4 bg-slate-100 rounded-lg" />
                    <div className="h-2 w-full bg-slate-100 rounded-full mt-4" />
                  </div>
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="card-saas border-2 border-dashed border-[#CFC0F8] rounded-2xl p-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center mx-auto mb-4">
                  <FolderPlus className="w-7 h-7" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#1D1B2A]">No projects yet</h3>
                <p className="mt-2 text-sm text-[#55526B] max-w-md mx-auto leading-relaxed">
                  Create your first project to generate a private 7-day invite code, or enter a code on the right to join your {partnerRoleLabel}&rsquo;s project.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="btn-gradient-primary mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create project
                </button>
              </div>
            ) : (
              <div className="grid gap-4">
                {projects.map((project) => {
                  const hasPartner = project.memberUids.length === 2;
                  const partnerName = isClient ? project.freelancerName : project.clientName;
                  const stageNum = project.scopeLocked ? 8 : Math.min(8, Math.max(1, project.currentStage || 1));
                  const stageMeta = PROJECT_STAGES[stageNum - 1] || PROJECT_STAGES[0];
                  const progressPct = Math.round((stageNum / 8) * 100);
                  const live = statsByProject[project.id];

                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className={`card-saas card-saas-hover w-full text-left rounded-2xl border overflow-hidden group cursor-pointer ${
                        project.scopeLocked
                          ? 'border-[#B2E3C7]'
                          : hasPartner
                            ? 'border-[#CFC0F8]/80'
                            : 'border-[#F7B9A6]/80'
                      }`}
                    >
                      <div className="p-5 sm:p-6 flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl font-bold text-[#1D1B2A] group-hover:text-[#5B3DF5] transition-colors truncate">
                                {project.title}
                              </h3>
                              {(() => {
                                const cat = getRequirementFormConfig(project.websiteType);
                                return (
                                  <span
                                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${cat.accentBg} ${cat.accentText} ${cat.accentBorder}`}
                                  >
                                    {cat.label}
                                  </span>
                                );
                              })()}
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                                  hasPartner
                                    ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                                    : 'bg-[#FFE0D6] text-[#8F3520] border-[#F7B9A6]'
                                }`}
                              >
                                {hasPartner ? 'Both joined' : `Waiting for ${partnerRoleLabel}`}
                              </span>
                              <span
                                className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded-full border ${stageMeta.bg} ${stageMeta.text} ${stageMeta.border}`}
                              >
                                Stage {stageNum}/8 &middot; {stageMeta.short}
                              </span>
                              {live && live.openPins > 0 && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#D9F0FF] text-[#124F7A]">
                                  {live.openPins} open pin{live.openPins === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>

                            {project.description ? (
                              <p className="text-sm text-[#55526B] line-clamp-2 leading-relaxed">
                                {project.description}
                              </p>
                            ) : (
                              <p className="text-sm text-[#55526B]/70 italic">
                                No description added yet.
                              </p>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4B2E8A] bg-[#E9DFFF] group-hover:bg-[#DDD0FD] px-3.5 py-2 rounded-xl transition-colors shrink-0 self-start">
                            Open
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                          </div>
                        </div>

                        {/* Progress bar + partner info */}
                        <div className="space-y-2 pt-3 border-t border-slate-100">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-[#FFF9F2] border border-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  project.scopeLocked ? 'bg-[#16794B]' : 'bg-[#5B3DF5]'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-mono text-[#55526B] tabular-nums shrink-0">
                              {progressPct}%
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55526B]">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                                  hasPartner
                                    ? isClient
                                      ? 'bg-[#5B3DF5]'
                                      : 'bg-[#16794B]'
                                    : 'bg-slate-300'
                                }`}
                              >
                                {hasPartner && partnerName ? partnerName.charAt(0).toUpperCase() : '?'}
                              </span>
                              {hasPartner
                                ? `${partnerRoleLabel === 'freelancer' ? 'Freelancer' : 'Client'}: ${partnerName}`
                                : `Open slot: ${partnerRoleLabel}`}
                            </span>
                            <span className="font-mono text-[11px]">
                              Updated {formatTimestamp(project.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sent join requests */}
            {outgoingJoinRequests.length > 0 && (
              <div className="pt-2 space-y-3">
                <h3 className="font-display text-base font-bold text-[#1D1B2A] px-1">
                  Your pending join requests
                </h3>
                <div className="card-saas border border-[#F7B9A6] rounded-2xl divide-y divide-[#F7B9A6]/40 overflow-hidden">
                  {outgoingJoinRequests.map((req) => (
                    <div
                      key={req.code}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1D1B2A] truncate">
                          {req.projectTitle}
                        </div>
                        <div className="text-xs text-[#55526B] mt-0.5">
                          Invited by {req.createdByName} &middot;{' '}
                          <span className="font-mono">{req.code}</span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#8F3520] bg-[#FFE0D6] px-3 py-1 rounded-full shrink-0">
                        Waiting for creator approval
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Right rail: Invite code + Recent Conversations + Latest Change Requests */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="card-saas border border-[#A7DCFF] rounded-2xl overflow-hidden">
              <div className="p-5 sm:p-6">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#124F7A] bg-[#D9F0FF] px-2.5 py-1 rounded-full mb-3">
                  <KeyRound className="w-3.5 h-3.5" />
                  Join with code
                </div>
                <h2 className="font-display text-xl font-bold text-[#1D1B2A]">
                  Have an invite code?
                </h2>
                <p className="mt-1.5 text-xs text-[#55526B] leading-relaxed">
                  Enter the single-use code shared by a {partnerRoleLabel}. You will request access and they approve you in.
                </p>

                <form onSubmit={handleLookup} className="mt-4 space-y-3">
                  <label htmlFor="invite-code-input" className="sr-only">
                    Invite code
                  </label>
                  <input
                    id="invite-code-input"
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="BR-XXXX-XXXX-XXXX"
                    className="w-full px-4 py-3 text-sm font-mono uppercase tracking-wider bg-[#FFF9F2] border border-[#A7DCFF] rounded-xl text-[#1D1B2A] placeholder:text-slate-400 focus:outline-none focus:border-[#1468A3]"
                  />
                  <button
                    type="submit"
                    disabled={lookupBusy || !codeInput.trim()}
                    className="btn-gradient-sky w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    {lookupBusy ? 'Checking...' : 'Check invite code'}
                  </button>
                </form>

                {lookupError && (
                  <div
                    role="alert"
                    className="mt-4 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                  >
                    {lookupError}
                  </div>
                )}

                {requestSuccess && (
                  <div className="mt-4 text-xs text-[#165A38] bg-[#DDF4E7] border border-[#B2E3C7] rounded-xl px-3.5 py-3">
                    {requestSuccess}
                  </div>
                )}

                {previewInvite && (() => {
                  const memberProject = projects.find((p) => p.id === previewInvite.projectId);
                  const isAlreadyAuthorized = Boolean(
                    memberProject ||
                      previewInvite.createdByUid === profile.uid ||
                      (previewInvite.status === 'approved' && previewInvite.requestedByUid === profile.uid)
                  );
                  const cat = getRequirementFormConfig(
                    memberProject?.websiteType || previewInvite.websiteType
                  );

                  return (
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                      <div className="bg-[#FFF9F2] rounded-xl p-3.5 border border-slate-200/70 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#124F7A]">
                            Project found
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${cat.accentBg} ${cat.accentText} ${cat.accentBorder}`}
                          >
                            {cat.label}
                          </span>
                        </div>
                        <div className="font-display font-bold text-[#1D1B2A] text-base">
                          {memberProject?.title || previewInvite.projectTitle}
                        </div>
                        <div className="text-xs text-[#55526B]">{cat.tagline}</div>
                        <div className="text-xs text-[#55526B] pt-1">
                          By {previewInvite.createdByName} ({previewInvite.createdByRole}) &middot;{' '}
                          {previewExpired ? 'Expired' : formatRelativeDaysLeft(previewInvite.expiresAt)}
                        </div>
                      </div>

                      {isAlreadyAuthorized ? (
                        <div className="space-y-2.5">
                          <div className="text-xs text-[#165A38] bg-[#DDF4E7] border border-[#B2E3C7] rounded-xl p-3 font-medium">
                            {previewInvite.createdByUid === profile.uid
                              ? 'You created this project and invitation.'
                              : 'You are verified and authorized to access this workspace.'}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProject(previewInvite.projectId)}
                            className="btn-gradient-mint w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                          >
                            Enter project workspace
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      ) : previewInvite.status !== 'active' ? (
                        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                          {previewInvite.status === 'requested' &&
                          previewInvite.requestedByUid === profile.uid
                            ? 'Your join request has been sent and is waiting for creator approval.'
                            : previewInvite.status === 'requested'
                              ? 'A join request has already been sent with this code.'
                              : previewInvite.status === 'revoked'
                                ? 'This invite code has been revoked.'
                                : 'This single-use invite code is no longer active.'}
                        </div>
                      ) : previewExpired ? (
                        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                          This invite expired on {formatExpiryDate(previewInvite.expiresAt)}.
                        </div>
                      ) : previewInvite.targetRole !== profile.role ? (
                        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                          This invite is for a {previewInvite.targetRole}, not a {profile.role}.
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={requestBusy}
                          onClick={handleSendJoinRequest}
                          className="btn-gradient-mint w-full px-4 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {requestBusy ? 'Sending request...' : 'Request to join project'}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Recent Conversations */}
            <div className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                  Recent Conversations
                </h3>
              </div>
              {recentConversations.length === 0 ? (
                <p className="text-xs text-[#55526B]">
                  No workspace messages yet. Open any project to start chatting.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recentConversations.slice(0, 4).map(({ project: p, message }) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectProject(p.id)}
                      className="w-full text-left rounded-xl bg-[#FFF9F2] hover:bg-[#E9DFFF]/35 border border-slate-100 p-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#1D1B2A]">
                        <span className="truncate">{p.title}</span>
                        <span className="text-[#55526B] font-normal shrink-0">
                          {formatTimestamp(message.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#55526B] truncate mt-1">
                        <strong>{message.senderName}:</strong> {message.body}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Latest Change Requests */}
            <div className="card-saas border border-[#B2E3C7]/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center">
                  <GitPullRequest className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                  Latest Change Requests
                </h3>
              </div>
              {allChangeRequests.length === 0 ? (
                <p className="text-xs text-[#55526B]">
                  No post-approval change requests logged across your projects.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {allChangeRequests.slice(0, 4).map((cr) => (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => onSelectProject(cr.projectId)}
                      className="w-full text-left rounded-xl bg-[#FFF9F2] hover:bg-[#DDF4E7]/40 border border-slate-100 p-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1D1B2A] truncate">
                          {cr.title}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize shrink-0 ${
                            cr.status === 'approved'
                              ? 'bg-[#DDF4E7] text-[#165A38]'
                              : cr.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-[#FFE0D6] text-[#8F3520]'
                          }`}
                        >
                          {cr.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#55526B] truncate mt-0.5">
                        {cr.projectTitle}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
