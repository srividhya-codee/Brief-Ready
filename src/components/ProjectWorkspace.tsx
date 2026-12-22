import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, doc, onSnapshot, query } from 'firebase/firestore';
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
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { PROJECT_STAGES } from '../config/websiteTypes';
import { getRequirementFormConfig } from '../config/requirementForms';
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
  type BriefIntelligenceResult,
  type BriefRecordDoc,
  type ChangeRequestDoc,
  type CommentDoc,
  type DesignBattleDoc,
  type DesignDnaItemDoc,
  type DiscoveryChoiceDoc,
  type FeedbackPinDoc,
  type HistoryEntryDoc,
  type InvitationDoc,
  type MessageDoc,
  type ProjectDoc,
  type ProjectMemberDoc,
  type RequirementDoc,
  type ScopeAgreementDoc,
  type UserProfile,
} from '../types';
import { BusinessDiscoveryPanel } from './stages/BusinessDiscoveryPanel';
import { DesignDnaPanel } from './stages/DesignDnaPanel';
import { DesignBattlePanel } from './stages/DesignBattlePanel';
import { BriefIntelligencePanel } from './stages/BriefIntelligencePanel';
import { CollaborationBriefPanel } from './stages/CollaborationBriefPanel';
import { RequirementsCollabPanel } from './stages/RequirementsCollabPanel';
import { ScopeLockPanel } from './stages/ScopeLockPanel';
import { ChangeImpactPanel } from './stages/ChangeImpactPanel';

interface ProjectWorkspaceProps {
  project: ProjectDoc;
  profile: UserProfile;
  projectInvitations: InvitationDoc[];
  justCreatedFromBrief?: boolean;
  onDismissBriefBanner?: () => void;
  onBack: () => void;
  onProjectDeleted: () => void;
}

export function ProjectWorkspace({
  project,
  profile,
  projectInvitations,
  justCreatedFromBrief = false,
  onDismissBriefBanner,
  onBack,
  onProjectDeleted,
}: ProjectWorkspaceProps) {
  const [activeStage, setActiveStage] = useState<number>(project.currentStage || 1);
  const [members, setMembers] = useState<ProjectMemberDoc[]>([]);
  const [history, setHistory] = useState<HistoryEntryDoc[]>([]);
  const [discoveryChoices, setDiscoveryChoices] = useState<DiscoveryChoiceDoc[]>([]);
  const [designDnaItems, setDesignDnaItems] = useState<DesignDnaItemDoc[]>([]);
  const [designBattles, setDesignBattles] = useState<DesignBattleDoc[]>([]);
  const [feedbackPins, setFeedbackPins] = useState<FeedbackPinDoc[]>([]);
  const [requirements, setRequirements] = useState<RequirementDoc[]>([]);
  const [scopeAgreements, setScopeAgreements] = useState<ScopeAgreementDoc[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequestDoc[]>([]);
  const [comments, setComments] = useState<CommentDoc[]>([]);
  const [messages, setMessages] = useState<MessageDoc[]>([]);
  const [briefRecord, setBriefRecord] = useState<BriefRecordDoc | null>(null);
  const [showLegacyIntel, setShowLegacyIntel] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  const [pinTarget, setPinTarget] = useState<{ id: string; label: string; imageSource: string } | null>(
    null
  );
  const [incomingScopeDraft, setIncomingScopeDraft] = useState<
    BriefIntelligenceResult['projectBriefDraft'] | null
  >(null);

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

  // Real-time subcollection listeners for all 8 stages
  useEffect(() => {
    const pid = project.id;
    const unsubs = [
      onSnapshot(
        query(collection(db, 'projects', pid, 'members')),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ProjectMemberDoc);
          list.sort((a, b) => (a.role === 'client' ? -1 : b.role === 'client' ? 1 : 0));
          setMembers(list);
        },
        (err) => setSubError(`Could not load members: ${err.message}`)
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'history')),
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
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'discoveryChoices')),
        (snap) => {
          setDiscoveryChoices(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiscoveryChoiceDoc, 'id'>) }))
          );
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'designDna')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DesignDnaItemDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
          );
          setDesignDnaItems(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'designBattles')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DesignBattleDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
          );
          setDesignBattles(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'feedbackPins')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FeedbackPinDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(a.createdAt) || 0) - (getTimestampMillis(b.createdAt) || 0)
          );
          setFeedbackPins(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'requirements')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RequirementDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
          );
          setRequirements(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'scopeAgreements')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ScopeAgreementDoc, 'id'>),
          }));
          list.sort((a, b) => b.version - a.version);
          setScopeAgreements(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'changeRequests')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChangeRequestDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
          );
          setChangeRequests(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'comments')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommentDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(b.createdAt) || 0) - (getTimestampMillis(a.createdAt) || 0)
          );
          setComments(list);
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, 'projects', pid, 'messages')),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MessageDoc, 'id'>),
          }));
          list.sort(
            (a, b) => (getTimestampMillis(a.createdAt) || 0) - (getTimestampMillis(b.createdAt) || 0)
          );
          setMessages(list);
        },
        () => {}
      ),
      onSnapshot(
        doc(db, 'projects', pid, 'briefRecords', 'current'),
        (snap) => {
          if (snap.exists()) {
            setBriefRecord({
              id: snap.id,
              ...(snap.data() as Omit<BriefRecordDoc, 'id'>),
            });
          } else {
            setBriefRecord(null);
          }
        },
        () => {}
      ),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
    };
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

  const openPinCount = feedbackPins.filter((p) => p.status === 'pending').length;
  const openChangeCount = changeRequests.filter((c) => c.status === 'pending').length;
  const openConflictCount = (briefRecord?.conflicts || []).filter((c) => c.status === 'open').length;
  const openQuestionCount = (briefRecord?.responses || []).filter((r) => r.status !== 'submitted').length;
  const latestScope = scopeAgreements[0] || null;
  const isScopeLocked = Boolean(
    (latestScope?.clientApproval === 'approved' && latestScope?.freelancerApproval === 'approved') &&
      (project.scopeLocked || latestScope?.status === 'locked')
  );

  const handleSelectStage = (stageNum: number) => {
    setActiveStage(stageNum);
    if (stageNum > (project.currentStage || 1)) {
      updateProjectDetails({
        project,
        currentStage: stageNum,
        actor: profile,
        historyAction: 'stage_opened',
        historySummary: `Moved project journey to Stage ${stageNum}: ${PROJECT_STAGES[stageNum - 1]?.title || ''}.`,
      }).catch(() => {});
    }
  };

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

  const activeStageMeta = PROJECT_STAGES[activeStage - 1] || PROJECT_STAGES[0];

  return (
    <div className="min-h-screen bg-dashboard-mesh flex flex-col">
      {/* Sticky SaaS Workspace Header */}
      <header className="bg-white/85 backdrop-blur-md border-b border-slate-200/70 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] hover:bg-[#FFF9F2] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Projects</span>
            </button>
            <span className="text-slate-300">/</span>
            <h1 className="font-display font-bold text-base sm:text-lg text-[#1D1B2A] truncate">
              {project.title}
            </h1>
            {(() => {
              const cat = getRequirementFormConfig(project.websiteType);
              return (
                <span
                  className={`hidden md:inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${cat.accentBg} ${cat.accentText} ${cat.accentBorder}`}
                >
                  {cat.label}
                </span>
              );
            })()}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isScopeLocked && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#DDF4E7] text-[#165A38] border border-[#B2E3C7]">
                <Lock className="w-3 h-3" />
                Scope locked
              </span>
            )}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${
                hasPartner
                  ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                  : 'bg-[#FFE0D6] text-[#8F3520] border-[#F7B9A6]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasPartner ? 'bg-[#16794B]' : 'bg-[#C2410C]'
                }`}
              />
              {hasPartner ? 'Both joined' : `Waiting for ${targetRole}`}
            </span>
            <span className="text-[11px] font-mono font-semibold text-[#4B2E8A] bg-[#E9DFFF] border border-[#CFC0F8] px-2.5 py-1 rounded-full">
              Stage {activeStage}/8
            </span>
          </div>
        </div>

        {/* 8-Stage Project Journey Navigation Bar */}
        <div className="border-t border-slate-100 bg-white/75">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 overflow-x-auto">
            <nav aria-label="Project Journey" className="flex items-center gap-2 min-w-max">
              {PROJECT_STAGES.map((st) => {
                const isActive = activeStage === st.num;
                const badgeCount =
                  st.num === 4
                    ? openPinCount
                    : st.num === 5
                      ? openConflictCount + openQuestionCount
                      : st.num === 6
                        ? requirements.length
                        : st.num === 8
                          ? openChangeCount
                          : 0;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => handleSelectStage(st.num)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                      isActive
                        ? `${st.bg} ${st.text} ${st.border} shadow-xs`
                        : 'bg-white text-[#55526B] border-slate-200/80 hover:border-slate-300 hover:text-[#1D1B2A]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-white text-[#1D1B2A]' : 'bg-[#FFF9F2] text-[#55526B]'
                      }`}
                    >
                      {st.num}
                    </span>
                    <span>{st.short}</span>
                    {badgeCount > 0 && (
                      <span className="text-[10px] font-mono bg-white/90 text-[#1D1B2A] px-1.5 py-0.2 rounded-full border border-slate-200/80 tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6 flex-1">
        {(actionError || subError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-sm text-rose-800 shadow-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionError || subError}</span>
          </div>
        )}

        {/* Prominent approval banner inside workspace */}
        {isCreator && pendingRequestInvite && !hasPartner && (
          <section className="card-saas border border-[#F7B9A6] rounded-2xl overflow-hidden">
            <div className="p-5 sm:p-6 bg-[#FFE0D6]/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8F3520]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Pending Join Request
                </div>
                <p className="text-sm sm:text-base font-semibold text-[#1D1B2A]">
                  {pendingRequestInvite.requestedByName} ({pendingRequestInvite.requestedByEmail}) wants to join as{' '}
                  <span className="capitalize text-[#4B2E8A]">
                    {pendingRequestInvite.requestedByRole}
                  </span>
                  .
                </p>
                <p className="text-xs text-[#55526B]">
                  Code{' '}
                  <span className="font-mono bg-white border border-[#F7B9A6] px-1.5 py-0.5 rounded">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] transition-colors disabled:opacity-50 cursor-pointer"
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

        {/* Post-brief invite handoff banner */}
        {justCreatedFromBrief && !hasPartner && (
          <section className="card-saas border border-[#B2E3C7] bg-[#DDF4E7]/50 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white text-[#165A38] border border-[#B2E3C7] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-[#1D1B2A]">
                  Your visual project brief is saved!
                </div>
                <p className="text-xs text-[#165A38] mt-0.5">
                  Generate your unique invite code on the right to share this brief with your {targetRole}.
                </p>
              </div>
            </div>
            {onDismissBriefBanner && (
              <button
                type="button"
                onClick={onDismissBriefBanner}
                aria-label="Dismiss banner"
                className="self-start sm:self-center p-1.5 rounded-lg text-[#165A38] hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </section>
        )}

        {/* Active stage content */}
        {activeStage === 1 && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left column: Shared Project Brief + 8-stage interactive journey overview */}
            <div className="lg:col-span-7 space-y-6">
              <section className="card-saas border border-[#CFC0F8]/70 rounded-2xl overflow-hidden">
                <div className="p-6 sm:p-7">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A]">
                        Stage 1 · Shared Project Brief
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A] mt-1">
                        {project.title}
                      </h2>
                    </div>
                    {!editing && (
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#4B2E8A] bg-[#E9DFFF] hover:bg-[#DDD0FD] transition-colors cursor-pointer shrink-0"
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
                          className="block text-xs font-semibold text-[#55526B] mb-1.5"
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
                          className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-[#CFC0F8] rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="ws-edit-desc"
                          className="block text-xs font-semibold text-[#55526B] mb-1.5"
                        >
                          Short description
                        </label>
                        <textarea
                          id="ws-edit-desc"
                          rows={4}
                          maxLength={VALIDATION.PROJECT_DESC_MAX}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-[#CFC0F8] rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] resize-none"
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
                          className="px-4 py-2 rounded-xl text-sm font-medium text-[#55526B] hover:bg-slate-100 cursor-pointer"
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
                      <p className="text-sm sm:text-[15px] text-[#55526B] leading-relaxed whitespace-pre-wrap">
                        {project.description ||
                          'No short description has been added yet. Use Edit to capture the initial goal for this website.'}
                      </p>
                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div className="rounded-xl bg-[#E9DFFF]/55 border border-[#CFC0F8]/70 p-3">
                          <div className="text-[#4B2E8A] font-medium">Website category</div>
                          <div className="font-bold text-[#1D1B2A] mt-0.5">
                            {getRequirementFormConfig(project.websiteType).label}
                          </div>
                        </div>
                        <div
                          className={`rounded-xl border p-3 ${
                            hasPartner
                              ? 'bg-[#DDF4E7]/65 border-[#B2E3C7]/80'
                              : 'bg-[#FFE0D6]/65 border-[#F7B9A6]/80'
                          }`}
                        >
                          <div
                            className={`font-medium ${
                              hasPartner ? 'text-[#165A38]' : 'text-[#8F3520]'
                            }`}
                          >
                            Workspace status
                          </div>
                          <div
                            className={`font-bold mt-0.5 ${
                              hasPartner ? 'text-[#165A38]' : 'text-[#8F3520]'
                            }`}
                          >
                            {hasPartner ? 'Shared with both roles' : `Awaiting ${targetRole}`}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#D9F0FF]/65 border border-[#A7DCFF]/80 p-3">
                          <div className="text-[#124F7A] font-medium">Last updated</div>
                          <div className="font-bold text-[#1D1B2A] mt-0.5">
                            {formatTimestamp(project.updatedAt)}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectStage(5)}
                          className="btn-gradient-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          {profile.role === 'client'
                            ? briefRecord?.sharedWithClient
                              ? 'Answer clarification questions'
                              : 'View shared AI brief'
                            : briefRecord?.analysis
                              ? 'Review AI analysis & client replies'
                              : 'Enter request & run AI analysis'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectStage(2)}
                          className="btn-gradient-mint inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                        >
                          {profile.role === 'client'
                            ? 'Submit website requirements'
                            : 'View category form'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectStage(7)}
                          className="px-4 py-2.5 rounded-xl bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-sm font-semibold cursor-pointer"
                        >
                          Approval &amp; PDF brief
                        </button>
                      </div>

                      {/* Live Shared Brief Status Snapshot */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div className="rounded-lg bg-[#FFF9F2] border border-slate-200/80 px-2.5 py-2">
                          <div className="text-[#55526B]">Original Request</div>
                          <div className="font-bold text-[#1D1B2A]">
                            {briefRecord?.originalRequest ? 'Saved' : 'Not entered'}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#E9DFFF]/45 border border-[#CFC0F8]/70 px-2.5 py-2">
                          <div className="text-[#4B2E8A]">AI Analysis</div>
                          <div className="font-bold text-[#1D1B2A]">
                            {briefRecord?.analysis
                              ? `${briefRecord.analysis.requirements.length} items`
                              : 'Pending'}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#D9F0FF]/45 border border-[#A7DCFF]/70 px-2.5 py-2">
                          <div className="text-[#124F7A]">Open Conflicts</div>
                          <div className="font-bold text-[#1D1B2A] tabular-nums">{openConflictCount}</div>
                        </div>
                        <div className="rounded-lg bg-[#DDF4E7]/50 border border-[#B2E3C7]/70 px-2.5 py-2">
                          <div className="text-[#165A38]">Scope Approval</div>
                          <div className="font-bold text-[#1D1B2A]">
                            {isScopeLocked ? 'Final Approved' : 'In Review'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Interactive 8-Stage Project Journey */}
              <section className="card-saas border border-slate-200/70 rounded-2xl p-6 sm:p-7">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#124F7A]">
                      Project Journey
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#1D1B2A] mt-0.5">
                      8 guided steps from idea to locked scope
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {PROJECT_STAGES.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => handleSelectStage(st.num)}
                      className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer hover:-translate-y-0.5 ${st.bg} ${st.border}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`text-[11px] font-mono font-bold ${st.text}`}>
                          Stage {st.num}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider bg-white/80 text-[#1D1B2A] px-2 py-0.5 rounded-full">
                          Open
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm text-[#1D1B2A]">
                        {st.title}
                      </div>
                      <div className="text-xs text-[#55526B] mt-0.5">{st.desc}</div>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Right column: Members, Private Invitation, Activity History */}
            <div className="lg:col-span-5 space-y-6">
              {/* Approved Members Roster */}
              <section className="card-saas border border-slate-200/70 rounded-2xl p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
                      Approved Members
                    </h3>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#1D1B2A] bg-[#FFF9F2] border border-slate-200 px-2.5 py-1 rounded-full tabular-nums">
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
                        className={`rounded-xl p-4 border transition-colors ${
                          member
                            ? isClientSlot
                              ? 'bg-[#DDF4E7]/50 border-[#B2E3C7]'
                              : 'bg-[#E9DFFF]/50 border-[#CFC0F8]'
                            : 'bg-[#FFF9F2] border-dashed border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isClientSlot
                                ? 'bg-[#DDF4E7] text-[#165A38]'
                                : 'bg-[#E9DFFF] text-[#4B2E8A]'
                            }`}
                          >
                            {slotRole}
                          </span>
                          {member && (
                            <span className="text-[11px] font-medium text-[#55526B]">
                              {member.joinedVia === 'creator' ? 'Creator' : 'Approved invite'}
                            </span>
                          )}
                        </div>
                        {member ? (
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${
                                isClientSlot ? 'bg-[#16794B]' : 'bg-[#5B3DF5]'
                              }`}
                            >
                              {member.displayName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#1D1B2A] truncate">
                                {member.displayName}
                                {member.uid === profile.uid && (
                                  <span className="text-xs font-normal text-[#55526B] ml-1.5">
                                    (you)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-[#55526B] truncate">{member.email}</div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm text-[#55526B]">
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
                <section className="card-saas border border-[#A7DCFF] rounded-2xl overflow-hidden">
                  <div className="p-6 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
                        Invite a {targetRole}
                      </h3>
                    </div>

                    <p className="text-xs text-[#55526B] leading-relaxed">
                      Generate a random single-use invite code and link valid for 7 days. You can revoke it anytime, and you approve the requester before they enter this workspace.
                    </p>

                    {currentInvite ? (
                      <div className="space-y-3">
                        <div className="bg-[#D9F0FF]/40 border border-[#A7DCFF] rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#124F7A]">
                              {currentInvite.status === 'requested'
                                ? 'Request pending approval'
                                : 'Active single-use code'}
                            </span>
                            <span className="text-[11px] font-mono font-semibold text-[#165A38] flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeDaysLeft(currentInvite.expiresAt)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 bg-white border border-[#A7DCFF] rounded-xl px-3.5 py-2.5">
                            <span className="font-mono text-sm font-bold tracking-wider text-[#1D1B2A] select-all">
                              {currentInvite.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy('code', currentInvite.code)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B3DF5] hover:text-[#4A2EDB] cursor-pointer shrink-0"
                            >
                              {copiedField === 'code' ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#16794B]" />
                                  <span className="text-[#165A38]">Copied</span>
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

                          <div className="text-[11px] text-[#55526B]">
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
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#1D1B2A] hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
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
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#55526B]">
                          Past codes
                        </div>
                        {sortedInvites
                          .filter((i) => i.status === 'revoked' || i.status === 'rejected')
                          .slice(0, 3)
                          .map((inv) => (
                            <div
                              key={inv.code}
                              className="flex items-center justify-between text-xs text-[#55526B]"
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

              {/* Activity History timeline */}
              <section className="card-saas border border-slate-200/70 rounded-2xl p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1D1B2A]">Project History</h3>
                </div>

                {history.length === 0 ? (
                  <p className="text-xs text-[#55526B]">No activity recorded yet.</p>
                ) : (
                  <ol className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {history.map((entry) => {
                      const isClientEntry = entry.actorRole === 'client';
                      return (
                        <li
                          key={entry.id}
                          className={`rounded-xl p-3 border text-xs leading-relaxed ${
                            isClientEntry
                              ? 'bg-[#DDF4E7]/40 border-[#B2E3C7]/70'
                              : 'bg-[#E9DFFF]/40 border-[#CFC0F8]/70'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                                isClientEntry ? 'bg-[#16794B]' : 'bg-[#5B3DF5]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-[#1D1B2A] font-medium">{entry.summary}</div>
                              <div className="text-[#55526B] mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold">{entry.actorName}</span>
                                <span
                                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold capitalize ${
                                    isClientEntry
                                      ? 'bg-[#DDF4E7] text-[#165A38]'
                                      : 'bg-[#E9DFFF] text-[#4B2E8A]'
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
                      <p className="text-xs text-[#1D1B2A] leading-relaxed">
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
                          className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#55526B] hover:bg-white cursor-pointer"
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
        )}

        {activeStage === 2 && (
          <BusinessDiscoveryPanel
            project={project}
            profile={profile}
            discoveryChoices={discoveryChoices}
            designDnaItems={designDnaItems}
            comments={comments}
            onGoToStage={handleSelectStage}
          />
        )}

        {activeStage === 3 && (
          <DesignDnaPanel
            project={project}
            profile={profile}
            designDnaItems={designDnaItems}
            onPinTarget={(id, label, imageSource) => {
              setPinTarget({ id, label, imageSource });
              handleSelectStage(4);
            }}
          />
        )}

        {activeStage === 4 && (
          <DesignBattlePanel
            project={project}
            profile={profile}
            battles={designBattles}
            feedbackPins={feedbackPins}
            initialPinTarget={pinTarget}
            onClearInitialPinTarget={() => setPinTarget(null)}
          />
        )}

        {activeStage === 5 && (
          <div className="space-y-6">
            <CollaborationBriefPanel
              project={project}
              profile={profile}
              briefRecord={briefRecord}
              comments={comments}
              designDnaItems={designDnaItems}
              latestScopeAgreement={latestScope}
              onGoToStage={handleSelectStage}
            />
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowLegacyIntel((prev) => !prev)}
                className="text-xs font-semibold text-[#4B2E8A] hover:underline cursor-pointer"
              >
                {showLegacyIntel
                  ? 'Hide Smart Brief Review (optional Design DNA analyzer)'
                  : 'Open Smart Brief Review (optional Design DNA & category analyzer)'}
              </button>
              {showLegacyIntel && (
                <div className="mt-4">
                  <BriefIntelligencePanel
                    project={project}
                    profile={profile}
                    discoveryChoices={discoveryChoices}
                    designDnaItems={designDnaItems}
                    requirements={requirements}
                    onApplyDraft={(draft) => {
                      setIncomingScopeDraft(draft);
                      handleSelectStage(7);
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeStage === 6 && (
          <RequirementsCollabPanel
            project={project}
            profile={profile}
            requirements={requirements}
            comments={comments}
            messages={messages}
          />
        )}

        {activeStage === 7 && (
          <ScopeLockPanel
            project={project}
            profile={profile}
            scopeAgreements={scopeAgreements}
            requirements={requirements}
            designDnaItems={designDnaItems}
            briefRecord={briefRecord}
            incomingDraft={incomingScopeDraft}
            onClearIncomingDraft={() => setIncomingScopeDraft(null)}
          />
        )}

        {activeStage === 8 && (
          <ChangeImpactPanel
            project={project}
            profile={profile}
            scopeAgreements={scopeAgreements}
            requirements={requirements}
            changeRequests={changeRequests}
          />
        )}

        {/* Stage Footer Next / Previous Navigation */}
        <footer className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
          <button
            type="button"
            disabled={activeStage <= 1}
            onClick={() => handleSelectStage(Math.max(1, activeStage - 1))}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-[#1D1B2A] hover:bg-[#FFF9F2] disabled:opacity-40 cursor-pointer"
          >
            &larr; Previous stage
          </button>
          <span className="text-xs text-[#55526B] hidden sm:inline">
            {activeStageMeta.title}
          </span>
          <button
            type="button"
            disabled={activeStage >= 8}
            onClick={() => handleSelectStage(Math.min(8, activeStage + 1))}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#5B3DF5] text-white hover:bg-[#4A2EDB] disabled:opacity-40 cursor-pointer"
          >
            Next stage &rarr;
          </button>
        </footer>
      </main>
    </div>
  );
}
