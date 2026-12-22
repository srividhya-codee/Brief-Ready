import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Edit3,
  History,
  KeyRound,
  Link2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  approveJoinRequest,
  declineJoinRequest,
  deleteSoloProject,
  generateProjectInvitation,
  revokeInvitation,
  updateProjectDetails,
} from '../lib/briefService';
import {
  buildInviteCodeUrl,
  formatExpiryDate,
  formatRelativeDaysLeft,
  formatTimestamp,
  getTimestampMillis,
  isInviteExpired,
} from '../lib/validation';
import {
  VALIDATION,
  type HistoryEntryDoc,
  type InvitationDoc,
  type ProjectDoc,
  type ProjectMemberDoc,
  type UserProfile,
} from '../types';

interface ProjectWorkspaceProps {
  project: ProjectDoc;
  profile: UserProfile;
  projectInvitations: InvitationDoc[];
  onBack: () => void;
  onProjectDeleted: () => void;
}

const PLANNED_STAGES = [
  {
    stage: 'Stage 1',
    title: 'Accounts, roles, projects & private invite codes',
    status: 'Live now',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    stage: 'Stage 2',
    title: 'Website type selection (Bakery, Tailoring, Custom)',
    status: 'Upcoming',
    dot: 'bg-orange-400',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  {
    stage: 'Stage 3',
    title: 'Website-type questions, layouts, and features config',
    status: 'Upcoming',
    dot: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    stage: 'Stage 4',
    title: 'Visual showcase: Like, Dislike, or Not sure choices',
    status: 'Upcoming',
    dot: 'bg-pink-400',
    badge: 'bg-pink-50 text-pink-700 border-pink-200',
  },
  {
    stage: 'Stage 5',
    title: 'AI-assisted discovery, suggestions & missing info',
    status: 'Upcoming',
    dot: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    stage: 'Stage 6',
    title: 'Shared workspace checklist, comments & chat',
    status: 'Upcoming',
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    stage: 'Stage 7',
    title: 'Separate approvals and final brief document',
    status: 'Upcoming',
    dot: 'bg-teal-500',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    stage: 'Stage 8',
    title: 'Post-approval scope-change tracking',
    status: 'Upcoming',
    dot: 'bg-rose-400',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

export function ProjectWorkspace({
  project,
  profile,
  projectInvitations,
  onBack,
  onProjectDeleted,
}: ProjectWorkspaceProps) {
  const [members, setMembers] = useState<ProjectMemberDoc[]>([]);
  const [history, setHistory] = useState<HistoryEntryDoc[]>([]);
  const [subError, setSubError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(project.title);
  const [editDescription, setEditDescription] = useState(project.description);
  const [saveBusy, setSaveBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [inviteBusy, setInviteBusy] = useState(false);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const isCreator = project.createdByUid === profile.uid;
  const hasPartner = project.memberUids.length === 2;
  const targetRole = project.createdByRole === 'client' ? 'freelancer' : 'client';

  useEffect(() => {
    setEditTitle(project.title);
    setEditDescription(project.description);
  }, [project.id, project.title, project.description]);

  // Real-time members roster listener
  useEffect(() => {
    const membersQuery = query(collection(db, 'projects', project.id, 'members'));
    return onSnapshot(
      membersQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ProjectMemberDoc);
        list.sort((a, b) => (a.role === 'client' ? -1 : b.role === 'client' ? 1 : 0));
        setMembers(list);
      },
      (err) => setSubError(`Could not load members: ${err.message}`)
    );
  }, [project.id]);

  // Real-time append-only history listener
  useEffect(() => {
    const historyQuery = query(collection(db, 'projects', project.id, 'history'));
    return onSnapshot(
      historyQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HistoryEntryDoc, 'id'>),
        }));
        list.sort(
          (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
        );
        setHistory(list);
      },
      (err) => setSubError(`Could not load history: ${err.message}`)
    );
  }, [project.id]);

  const sortedInvites = useMemo(() => {
    return [...projectInvitations].sort(
      (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
    );
  }, [projectInvitations]);

  const pendingRequestInvite = sortedInvites.find((inv) => inv.status === 'requested') || null;
  const activeInvite =
    sortedInvites.find((inv) => inv.status === 'active' && !isInviteExpired(inv.expiresAt)) || null;
  const currentInvite = pendingRequestInvite || activeInvite;

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      setActionError('Project title cannot be empty.');
      return;
    }
    setSaveBusy(true);
    setActionError(null);
    try {
      await updateProjectDetails({
        project,
        title: editTitle,
        description: editDescription,
        actor: profile,
      });
      setEditing(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setSaveBusy(false);
    }
  };

  const handleGenerateInvite = async () => {
    setInviteBusy(true);
    setActionError(null);
    try {
      await generateProjectInvitation({
        project,
        actor: profile,
        existingInvitesToRevoke: sortedInvites.filter(
          (inv) => inv.status === 'active' || inv.status === 'requested'
        ),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not generate invite code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRevoke = async (inv: InvitationDoc) => {
    setInviteBusy(true);
    setActionError(null);
    try {
      await revokeInvitation({ invitation: inv, actor: profile });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not revoke invite code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleApprove = async (inv: InvitationDoc) => {
    setInviteBusy(true);
    setActionError(null);
    try {
      await approveJoinRequest({ invitation: inv, project, actor: profile });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not approve join request.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleDecline = async (inv: InvitationDoc) => {
    setInviteBusy(true);
    setActionError(null);
    try {
      await declineJoinRequest({ invitation: inv, actor: profile });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not decline join request.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopy = async (kind: 'code' | 'link', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setActionError('Clipboard copy was blocked by your browser. Select and copy manually.');
    }
  };

  const handleDeleteProject = async () => {
    setDeleteBusy(true);
    setActionError(null);
    try {
      await deleteSoloProject(project.id);
      onProjectDeleted();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete project.');
      setDeleteBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-dashboard-mesh flex flex-col">
      {/* Glass workspace navbar */}
      <header className="bg-white/80 backdrop-blur-md border-b border-violet-100/90 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Projects</span>
            </button>
            <span className="text-slate-300">/</span>
            <h1 className="font-display font-bold text-base sm:text-lg text-[#1E1B2E] truncate">
              {project.title}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
                hasPartner
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-orange-50 text-orange-700 border-orange-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasPartner ? 'bg-emerald-500' : 'bg-orange-400'
                }`}
              />
              {hasPartner ? 'Both members joined' : `Waiting for ${targetRole}`}
            </span>
            <span className="text-[11px] font-mono font-semibold text-violet-700 bg-violet-50 border border-violet-200 px-2.5 py-1 rounded-full">
              Stage 1/8
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 flex-1">
        {(actionError || subError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-sm text-rose-800 shadow-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionError || subError}</span>
          </div>
        )}

        {/* Prominent approval banner inside workspace */}
        {isCreator && pendingRequestInvite && !hasPartner && (
          <section className="card-saas border border-orange-200 rounded-3xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-orange-400 via-rose-400 to-pink-400" />
            <div className="p-5 sm:p-6 bg-gradient-to-r from-orange-50/70 via-rose-50/40 to-white flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-700">
                  <Sparkles className="w-3.5 h-3.5" />
                  Pending Join Request
                </div>
                <p className="text-sm sm:text-base font-semibold text-[#1E1B2E]">
                  {pendingRequestInvite.requestedByName} ({pendingRequestInvite.requestedByEmail}) wants to join as{' '}
                  <span className="capitalize text-violet-700">
                    {pendingRequestInvite.requestedByRole}
                  </span>
                  .
                </p>
                <p className="text-xs text-[#5C5872]">
                  Code{' '}
                  <span className="font-mono bg-white border border-orange-200 px-1.5 py-0.5 rounded">
                    {pendingRequestInvite.code}
                  </span>{' '}
                  &middot;{' '}
                  {isInviteExpired(pendingRequestInvite.expiresAt)
                    ? 'Expired — generate a new invite to approve'
                    : `Expires ${formatExpiryDate(pendingRequestInvite.expiresAt)}`}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={inviteBusy}
                  onClick={() => handleDecline(pendingRequestInvite)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-[#5C5872] hover:text-[#1E1B2E] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Decline
                </button>
                <button
                  type="button"
                  disabled={inviteBusy || isInviteExpired(pendingRequestInvite.expiresAt)}
                  onClick={() => handleApprove(pendingRequestInvite)}
                  className="btn-gradient-mint inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {inviteBusy ? 'Saving...' : 'Approve & share workspace'}
                </button>
              </div>
            </div>
          </section>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left column: Brief + Colourful 8-stage roadmap */}
          <div className="lg:col-span-7 space-y-6">
            <section className="card-saas border border-violet-100 rounded-3xl overflow-hidden">
              <div className="h-1.5 w-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-sky-400" />
              <div className="p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-violet-700">
                      Shared Project Brief
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B2E] mt-1">
                      {project.title}
                    </h2>
                  </div>
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 transition-colors cursor-pointer shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                </div>

                {editing ? (
                  <form onSubmit={handleSaveDetails} className="space-y-4">
                    <div>
                      <label
                        htmlFor="ws-edit-title"
                        className="block text-xs font-semibold text-[#5C5872] mb-1.5"
                      >
                        Project title
                      </label>
                      <input
                        id="ws-edit-title"
                        type="text"
                        required
                        maxLength={VALIDATION.PROJECT_TITLE_MAX}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1E1B2E] focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ws-edit-desc"
                        className="block text-xs font-semibold text-[#5C5872] mb-1.5"
                      >
                        Short description
                      </label>
                      <textarea
                        id="ws-edit-desc"
                        rows={4}
                        maxLength={VALIDATION.PROJECT_DESC_MAX}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm bg-violet-50/30 border border-violet-200 rounded-xl text-[#1E1B2E] focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 resize-none"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        disabled={saveBusy}
                        onClick={() => {
                          setEditing(false);
                          setEditTitle(project.title);
                          setEditDescription(project.description);
                        }}
                        className="px-4 py-2 rounded-xl text-sm font-medium text-[#5C5872] hover:bg-slate-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saveBusy || !editTitle.trim()}
                        className="btn-gradient-primary px-5 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {saveBusy ? 'Saving...' : 'Save changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-5">
                    <p className="text-sm sm:text-[15px] text-[#5C5872] leading-relaxed whitespace-pre-wrap">
                      {project.description ||
                        'No short description has been added yet. Use Edit to capture the initial goal for this website.'}
                    </p>
                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl bg-violet-50/70 border border-violet-100 p-3">
                        <div className="text-violet-700/80 font-medium">Created by</div>
                        <div className="font-bold text-[#1E1B2E] capitalize mt-0.5">
                          {project.createdByRole}
                        </div>
                      </div>
                      <div
                        className={`rounded-xl border p-3 ${
                          hasPartner
                            ? 'bg-emerald-50/70 border-emerald-100'
                            : 'bg-orange-50/70 border-orange-100'
                        }`}
                      >
                        <div
                          className={`font-medium ${
                            hasPartner ? 'text-emerald-700/80' : 'text-orange-700/80'
                          }`}
                        >
                          Workspace status
                        </div>
                        <div
                          className={`font-bold mt-0.5 ${
                            hasPartner ? 'text-emerald-800' : 'text-orange-800'
                          }`}
                        >
                          {hasPartner ? 'Shared with both roles' : `Awaiting ${targetRole}`}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-3">
                        <div className="text-sky-700/80 font-medium">Last updated</div>
                        <div className="font-bold text-[#1E1B2E] mt-0.5">
                          {formatTimestamp(project.updatedAt)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Colourful 8-stage roadmap preview (informational only, no fake buttons) */}
            <section className="card-saas border border-slate-200/70 rounded-3xl p-6 sm:p-7">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-700">
                    Workspace Roadmap
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#1E1B2E] mt-0.5">
                    Stage 1 setup ready{hasPartner ? '' : ' — invite your collaborator next'}
                  </h3>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <p className="text-sm text-[#5C5872] leading-relaxed mb-5">
                The database model and access rules are already prepared for all 8 stages. Only Stage 1 is enabled right now so sign-in, roles, invitations, and shared project access stay fully real with zero fake buttons.
              </p>

              <div className="space-y-2">
                {PLANNED_STAGES.map((item) => (
                  <div
                    key={item.stage}
                    className={`rounded-xl px-4 py-3 flex items-center justify-between gap-3 border ${
                      item.status === 'Live now'
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-white/80 border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                      <span className="text-[11px] font-mono font-semibold text-[#5C5872] shrink-0 w-16">
                        {item.stage}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          item.status === 'Live now'
                            ? 'font-semibold text-[#1E1B2E]'
                            : 'text-[#5C5872]'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${item.badge}`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right column: Members, Private Invitation, Activity History */}
          <div className="lg:col-span-5 space-y-6">
            {/* Approved Members Roster */}
            <section className="card-saas border border-slate-200/70 rounded-3xl p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1E1B2E]">
                    Approved Members
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-[#1E1B2E] bg-slate-100 px-2.5 py-1 rounded-full tabular-nums">
                  {project.memberUids.length}/2
                </span>
              </div>

              <div className="space-y-3">
                {(['client', 'freelancer'] as const).map((slotRole) => {
                  const member = members.find((m) => m.role === slotRole);
                  const isClientSlot = slotRole === 'client';
                  return (
                    <div
                      key={slotRole}
                      className={`rounded-2xl p-4 border transition-colors ${
                        member
                          ? isClientSlot
                            ? 'bg-gradient-to-br from-emerald-50/80 to-teal-50/40 border-emerald-200'
                            : 'bg-gradient-to-br from-violet-50/80 to-fuchsia-50/40 border-violet-200'
                          : 'bg-slate-50/60 border-dashed border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isClientSlot
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-violet-100 text-violet-800'
                          }`}
                        >
                          {slotRole}
                        </span>
                        {member && (
                          <span className="text-[11px] font-medium text-[#5C5872]">
                            {member.joinedVia === 'creator' ? 'Creator' : 'Approved invite'}
                          </span>
                        )}
                      </div>
                      {member ? (
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${
                              isClientSlot
                                ? 'bg-gradient-to-br from-emerald-500 to-teal-500'
                                : 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
                            }`}
                          >
                            {member.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#1E1B2E] truncate">
                              {member.displayName}
                              {member.uid === profile.uid && (
                                <span className="text-xs font-normal text-[#5C5872] ml-1.5">
                                  (you)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#5C5872] truncate">{member.email}</div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-[#5C5872]">
                          Waiting for a {slotRole} to join
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Private Invitation Card (creator only, until both joined) */}
            {isCreator && !hasPartner && (
              <section className="card-saas border border-sky-200/80 rounded-3xl overflow-hidden">
                <div className="h-1.5 w-full bg-gradient-to-r from-sky-400 via-cyan-400 to-violet-500" />
                <div className="p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-700 flex items-center justify-center">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#1E1B2E]">
                      Invite a {targetRole}
                    </h3>
                  </div>

                  <p className="text-xs text-[#5C5872] leading-relaxed">
                    Generate a random single-use invite code and link valid for 7 days. You can revoke it anytime, and you approve the requester before they enter this workspace.
                  </p>

                  {currentInvite ? (
                    <div className="space-y-3">
                      <div className="bg-gradient-to-br from-sky-50/80 via-white to-violet-50/80 border border-sky-200 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                            {currentInvite.status === 'requested'
                              ? 'Request pending approval'
                              : 'Active single-use code'}
                          </span>
                          <span className="text-[11px] font-mono font-semibold text-emerald-700 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatRelativeDaysLeft(currentInvite.expiresAt)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 bg-white border border-sky-200 rounded-xl px-3.5 py-2.5 shadow-xs">
                          <span className="font-mono text-sm font-bold tracking-wider text-[#1E1B2E] select-all">
                            {currentInvite.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('code', currentInvite.code)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer shrink-0"
                          >
                            {copiedField === 'code' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopy('link', buildInviteCodeUrl(currentInvite.code))}
                          className="btn-gradient-sky w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer"
                        >
                          {copiedField === 'link' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Invite link copied
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" />
                              Copy shareable invite link
                            </>
                          )}
                        </button>

                        <div className="text-[11px] text-[#5C5872]">
                          Expires {formatExpiryDate(currentInvite.expiresAt)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={inviteBusy}
                          onClick={() => handleRevoke(currentInvite)}
                          className="flex-1 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          Revoke invite
                        </button>
                        <button
                          type="button"
                          disabled={inviteBusy}
                          onClick={handleGenerateInvite}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#1E1B2E] hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Replace code
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={inviteBusy}
                      onClick={handleGenerateInvite}
                      className="btn-gradient-sky w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {inviteBusy ? 'Generating...' : 'Generate invite code & link'}
                    </button>
                  )}

                  {sortedInvites.filter((i) => i.status === 'revoked' || i.status === 'rejected')
                    .length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5872]">
                        Past codes
                      </div>
                      {sortedInvites
                        .filter((i) => i.status === 'revoked' || i.status === 'rejected')
                        .slice(0, 3)
                        .map((inv) => (
                          <div
                            key={inv.code}
                            className="flex items-center justify-between text-xs text-[#5C5872]"
                          >
                            <span className="font-mono line-through">{inv.code}</span>
                            <span className="capitalize">{inv.status}</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Activity History timeline with distinct Client vs Freelancer colours */}
            <section className="card-saas border border-slate-200/70 rounded-3xl p-6">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-100 to-pink-100 text-violet-700 flex items-center justify-center">
                  <History className="w-4 h-4" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#1E1B2E]">Project History</h3>
              </div>

              {history.length === 0 ? (
                <p className="text-xs text-[#5C5872]">No activity recorded yet.</p>
              ) : (
                <ol className="space-y-3">
                  {history.map((entry) => {
                    const isClientEntry = entry.actorRole === 'client';
                    return (
                      <li
                        key={entry.id}
                        className={`rounded-xl p-3 border text-xs leading-relaxed ${
                          isClientEntry
                            ? 'bg-emerald-50/45 border-emerald-100'
                            : 'bg-violet-50/45 border-violet-100'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                              isClientEntry ? 'bg-emerald-500' : 'bg-violet-500'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-[#1E1B2E] font-medium">{entry.summary}</div>
                            <div className="text-[#5C5872] mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold">{entry.actorName}</span>
                              <span
                                className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold capitalize ${
                                  isClientEntry
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-violet-100 text-violet-800'
                                }`}
                              >
                                {entry.actorRole}
                              </span>
                              <span>&middot; {formatTimestamp(entry.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Solo Creator Delete Action */}
            {isCreator && !hasPartner && (
              <section className="rounded-2xl border border-rose-200/70 bg-rose-50/40 p-5">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete this project
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#1E1B2E] leading-relaxed">
                      Permanently delete <span className="font-semibold">{project.title}</span>? This is only available before a second member joins.
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={handleDeleteProject}
                        className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                      >
                        {deleteBusy ? 'Deleting...' : 'Confirm delete'}
                      </button>
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={() => setConfirmDelete(false)}
                        className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#5C5872] hover:bg-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
