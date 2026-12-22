import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  FolderKanban,
  FolderPlus,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { InvitationDoc, ProjectDoc, UserProfile } from '../types';
import { lookupInvitationByCode, requestToJoinProject } from '../lib/briefService';
import {
  formatExpiryDate,
  formatRelativeDaysLeft,
  formatTimestamp,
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
  onSelectProject: (projectId: string) => void;
  onApproveRequest: (invitation: InvitationDoc) => Promise<void>;
  onDeclineRequest: (invitation: InvitationDoc) => Promise<void>;
  onSignOut: () => void;
}

const STAGE_PROGRESS: Record<ProjectDoc['status'], { step: number; label: string; pct: number; bar: string; badge: string }> = {
  setup: {
    step: 1,
    label: 'Stage 1 · Setup',
    pct: 18,
    bar: 'from-violet-500 to-fuchsia-400',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  discovery: {
    step: 3,
    label: 'Discovery',
    pct: 42,
    bar: 'from-sky-400 to-cyan-400',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  review: {
    step: 6,
    label: 'Review',
    pct: 68,
    bar: 'from-orange-400 to-amber-400',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  approved: {
    step: 7,
    label: 'Approved',
    pct: 88,
    bar: 'from-emerald-400 to-teal-400',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  locked: {
    step: 8,
    label: 'Locked',
    pct: 100,
    bar: 'from-emerald-500 to-cyan-500',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
  },
};

export function Dashboard({
  profile,
  projects,
  projectsLoading,
  projectsError,
  incomingJoinRequests,
  outgoingJoinRequests,
  onOpenNewProject,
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

  const isClient = profile.role === 'client';
  const partnerRoleLabel = isClient ? 'freelancer' : 'client';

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

  const readyCount = projects.filter((p) => p.memberUids.length === 2).length;
  const waitingCount = projects.length - readyCount;
  const alignmentPct =
    projects.length > 0 ? Math.round((readyCount / projects.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-dashboard-mesh flex flex-col">
      {/* Sticky glass SaaS navbar */}
      <header className="bg-white/80 backdrop-blur-md border-b border-violet-100/90 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-base shrink-0">
              B
            </div>
            <span className="font-display font-bold text-lg text-[#1E1B2E]">BriefReady</span>
            <span className="hidden sm:inline-block text-slate-300">/</span>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                isClient
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : 'bg-violet-50 text-violet-700 border border-violet-200/80'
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
                    isClient ? 'ring-emerald-200' : 'ring-violet-200'
                  }`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 text-white ${
                    isClient
                      ? 'bg-gradient-to-br from-emerald-400 to-teal-500'
                      : 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
                  }`}
                >
                  {profile.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-right min-w-0">
                <div className="text-sm font-semibold text-[#1E1B2E] leading-none truncate">
                  {profile.displayName}
                </div>
                <div className="text-[11px] text-[#5C5872] mt-0.5 truncate">{profile.email}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 flex-1">
        {/* Vibrant greeting banner */}
        <section className="card-saas border border-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 w-52 h-52 rounded-full bg-gradient-to-br from-violet-200/45 via-pink-200/40 to-orange-100/45 blur-2xl"
          />
          <div className="relative z-10">
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] px-3 py-1 rounded-full mb-2.5 ${
                isClient
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-violet-50 text-violet-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isClient ? 'Client Dashboard' : 'Freelancer Dashboard'}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B2E]">
              Your website projects
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-[#5C5872] max-w-xl leading-relaxed">
              {isClient
                ? 'Start a new project to invite a freelancer, or enter a code from your freelancer to request access.'
                : 'Start a new project to invite a client, or enter a code from your client to request access.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenNewProject}
            className="btn-gradient-primary relative z-10 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white text-sm font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            New project
          </button>
        </section>

        {/* Colourful Metrics Row with progress bar */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="card-saas border border-violet-100 rounded-2xl p-5 relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-violet-400 to-indigo-400 absolute top-0 left-0" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-violet-700">
                  Active Projects
                </div>
                <div className="font-display text-3xl font-bold text-[#1E1B2E] mt-1 tabular-nums">
                  {projectsLoading ? '—' : projects.length}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-600 flex items-center justify-center">
                <FolderKanban className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 text-xs text-[#5C5872]">Workspaces you belong to</div>
          </div>

          <div className="card-saas border border-emerald-100 rounded-2xl p-5 relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-emerald-400 to-teal-400 absolute top-0 left-0" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Both Joined
                </div>
                <div className="font-display text-3xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {projectsLoading ? '—' : readyCount}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 h-2 bg-emerald-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${alignmentPct}%` }}
                />
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                {alignmentPct}%
              </span>
            </div>
          </div>

          <div className="card-saas border border-orange-100 rounded-2xl p-5 relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-orange-400 to-rose-400 absolute top-0 left-0" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-orange-700">
                  Pending Action
                </div>
                <div className="font-display text-3xl font-bold text-orange-600 mt-1 tabular-nums">
                  {projectsLoading ? '—' : incomingJoinRequests.length + waitingCount}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-100 to-rose-100 text-orange-600 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 text-xs text-[#5C5872]">
              {incomingJoinRequests.length > 0
                ? `${incomingJoinRequests.length} request(s) ready to approve`
                : 'Invites awaiting collaborator'}
            </div>
          </div>
        </section>

        {/* Incoming Join Requests awaiting creator approval */}
        {incomingJoinRequests.length > 0 && (
          <section className="card-saas border border-orange-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-orange-50 via-rose-50 to-amber-50 border-b border-orange-200/70 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1E1B2E]">
                  Join requests awaiting your approval
                </h2>
                <p className="text-xs text-[#5C5872] mt-0.5">
                  Review each verified Google account before granting access to your project.
                </p>
              </div>
              <span className="text-xs font-semibold text-orange-700 bg-white border border-orange-200 px-3 py-1 rounded-full tabular-nums shrink-0 shadow-xs">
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

            <div className="divide-y divide-orange-100/80">
              {incomingJoinRequests.map((inv) => {
                const expired = isInviteExpired(inv.expiresAt);
                const busy = decisionBusyCode === inv.code;
                return (
                  <div
                    key={inv.code}
                    className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/90"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-rose-400 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {(inv.requestedByName || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#1E1B2E]">{inv.requestedByName}</span>
                          <span className="text-xs text-[#5C5872]">{inv.requestedByEmail}</span>
                          <span className="text-[11px] font-semibold uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200 px-2 py-0.5 rounded-full">
                            {inv.requestedByRole}
                          </span>
                        </div>
                        <div className="text-sm text-[#5C5872]">
                          Requesting to join{' '}
                          <span className="font-semibold text-[#1E1B2E]">{inv.projectTitle}</span>{' '}
                          using{' '}
                          <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-[#1E1B2E]">
                            {inv.code}
                          </span>
                        </div>
                        <div className="text-xs text-[#5C5872] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-orange-500" />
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
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busy || expired}
                        onClick={() => handleApprove(inv)}
                        className="btn-gradient-mint inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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

        {/* Main 2-column layout */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Projects list */}
          <section className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-xl font-bold text-[#1E1B2E]">
                Projects you belong to
              </h2>
              <span className="text-xs font-medium text-[#5C5872] bg-white/80 border border-slate-200/80 px-2.5 py-1 rounded-full">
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
                    <div className="h-5 w-1/2 bg-violet-100/70 rounded-lg" />
                    <div className="h-4 w-3/4 bg-slate-100 rounded-lg" />
                    <div className="h-2 w-full bg-slate-100 rounded-full mt-4" />
                  </div>
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="card-saas border-2 border-dashed border-violet-200 rounded-3xl p-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-100 via-pink-100 to-orange-100 text-violet-600 flex items-center justify-center mx-auto mb-4 shadow-inner">
                  <FolderPlus className="w-7 h-7" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#1E1B2E]">No projects yet</h3>
                <p className="mt-2 text-sm text-[#5C5872] max-w-md mx-auto leading-relaxed">
                  Create your first project to generate a private 7-day invite code, or enter a code on the right to join your {partnerRoleLabel}&rsquo;s project.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="btn-gradient-primary mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-white text-sm font-semibold cursor-pointer"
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
                  const stageMeta = STAGE_PROGRESS[project.status] || STAGE_PROGRESS.setup;
                  const progressPct = hasPartner ? Math.max(stageMeta.pct, 25) : 12;

                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className={`card-saas card-saas-hover w-full text-left rounded-2xl border overflow-hidden group cursor-pointer ${
                        hasPartner
                          ? 'border-emerald-200/80 hover:border-emerald-400'
                          : 'border-orange-200/80 hover:border-orange-400'
                      }`}
                    >
                      <div
                        className={`h-1.5 w-full bg-gradient-to-r ${
                          hasPartner
                            ? 'from-emerald-400 via-teal-400 to-cyan-400'
                            : 'from-orange-400 via-amber-400 to-pink-400'
                        }`}
                      />
                      <div className="p-5 sm:p-6 flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl font-bold text-[#1E1B2E] group-hover:text-violet-700 transition-colors truncate">
                                {project.title}
                              </h3>
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                                  hasPartner
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-orange-50 text-orange-700 border-orange-200'
                                }`}
                              >
                                {hasPartner ? 'Workspace active' : `Waiting for ${partnerRoleLabel}`}
                              </span>
                              <span
                                className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded-full border ${stageMeta.badge}`}
                              >
                                {stageMeta.label}
                              </span>
                            </div>

                            {project.description ? (
                              <p className="text-sm text-[#5C5872] line-clamp-2 leading-relaxed">
                                {project.description}
                              </p>
                            ) : (
                              <p className="text-sm text-[#5C5872]/70 italic">
                                No description added yet.
                              </p>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 bg-violet-50 group-hover:bg-violet-100 px-3.5 py-2 rounded-xl transition-colors shrink-0 self-start">
                            Open
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                          </div>
                        </div>

                        {/* Colourful progress bar + partner info */}
                        <div className="space-y-2.5 pt-3 border-t border-slate-100">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full bg-gradient-to-r ${stageMeta.bar} rounded-full transition-all duration-500`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-mono text-[#5C5872] tabular-nums shrink-0">
                              {hasPartner ? '2/2 joined' : '1/2 joined'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5872]">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                                  hasPartner
                                    ? isClient
                                      ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
                                      : 'bg-gradient-to-br from-emerald-400 to-teal-500'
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
              <div className="pt-4 space-y-3">
                <h3 className="font-display text-base font-bold text-[#1E1B2E] px-1">
                  Your pending join requests
                </h3>
                <div className="card-saas border border-amber-200/80 rounded-2xl divide-y divide-amber-100/80 overflow-hidden">
                  {outgoingJoinRequests.map((req) => (
                    <div
                      key={req.code}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1E1B2E] truncate">
                          {req.projectTitle}
                        </div>
                        <div className="text-xs text-[#5C5872] mt-0.5">
                          Invited by {req.createdByName} &middot;{' '}
                          <span className="font-mono">{req.code}</span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-orange-700 bg-orange-50 border border-orange-200 px-3 py-1 rounded-full shrink-0">
                        Waiting for creator approval
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Right rail: Join a project by invite code */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="card-saas border border-sky-200/80 rounded-3xl overflow-hidden">
              <div className="h-1.5 w-full bg-gradient-to-r from-sky-400 via-cyan-400 to-indigo-500" />
              <div className="p-6">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full mb-3">
                  <KeyRound className="w-3.5 h-3.5" />
                  Join with code
                </div>
                <h2 className="font-display text-xl font-bold text-[#1E1B2E]">
                  Have an invite code?
                </h2>
                <p className="mt-1.5 text-sm text-[#5C5872] leading-relaxed">
                  Enter the single-use code shared by a {partnerRoleLabel}. You will request access and they approve you in.
                </p>

                <form onSubmit={handleLookup} className="mt-4 space-y-3">
                  <div>
                    <label htmlFor="invite-code-input" className="sr-only">
                      Invite code
                    </label>
                    <input
                      id="invite-code-input"
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder="BR-XXXX-XXXX-XXXX"
                      className="w-full px-4 py-3 text-sm font-mono uppercase tracking-wider bg-sky-50/40 border border-sky-200 rounded-xl text-[#1E1B2E] placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={lookupBusy || !codeInput.trim()}
                    className="btn-gradient-sky w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    {lookupBusy ? 'Checking...' : 'Check invite code'}
                  </button>
                </form>

                {lookupError && (
                  <div
                    role="alert"
                    className="mt-4 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 leading-relaxed"
                  >
                    {lookupError}
                  </div>
                )}

                {requestSuccess && (
                  <div className="mt-4 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-3 leading-relaxed">
                    {requestSuccess}
                  </div>
                )}

                {previewInvite && (
                  <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                        Project found
                      </div>
                      <div className="font-semibold text-[#1E1B2E] text-sm mt-0.5">
                        {previewInvite.projectTitle}
                      </div>
                      <div className="text-xs text-[#5C5872] mt-1">
                        By {previewInvite.createdByName} ({previewInvite.createdByRole}) &middot;{' '}
                        {previewExpired ? 'Expired' : formatRelativeDaysLeft(previewInvite.expiresAt)}
                      </div>
                    </div>

                    {previewInvite.createdByUid === profile.uid ? (
                      <div className="text-xs text-[#5C5872] bg-slate-50 rounded-xl p-3">
                        You created this invitation.
                      </div>
                    ) : previewInvite.status !== 'active' ? (
                      <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3">
                        {previewInvite.status === 'requested'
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
                )}
              </div>
            </div>

            {/* Quiet roadmap info card */}
            <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-pink-50/80 p-5 text-xs text-[#5C5872] leading-relaxed space-y-2 shadow-sm">
              <div className="font-mono font-semibold uppercase tracking-wider text-violet-700">
                Stage 1 of 8 active
              </div>
              <p>
                Every invite code is single-use, expires in 7 days, can be revoked anytime, and requires creator approval before the workspace opens to both accounts.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
