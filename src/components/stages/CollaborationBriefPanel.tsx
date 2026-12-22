import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  History,
  ImagePlus,
  Loader2,
  MessageSquare,
  Plus,
  Quote,
  Reply,
  Save,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DOMAIN_CONFIGS, DOMAIN_LIST, type ProjectDomain } from '../../config/domains';
import {
  getReplyParentId,
  isReplyTargetId,
  makeReplyTargetId,
} from '../../config/requirementForms';
import {
  addComment,
  addDesignDnaReference,
  addManualConflict,
  analyzeOriginalRequest,
  deleteDesignDnaReference,
  detectBriefConflicts,
  resolveConflict,
  saveAnalysisToProject,
  saveClientBriefResponses,
  saveOriginalRequest,
  toggleShareBriefWithClient,
} from '../../lib/briefService';
import { compressImageToDataUrl } from '../../lib/imageUtils';
import { formatTimestamp } from '../../lib/validation';
import type {
  BriefRecordDoc,
  CommentDoc,
  DesignDnaItemDoc,
  ProjectDoc,
  RequirementAnalysisStatus,
  ScopeAgreementDoc,
  UserProfile,
} from '../../types';

interface CollaborationBriefPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  briefRecord: BriefRecordDoc | null;
  comments: CommentDoc[];
  designDnaItems: DesignDnaItemDoc[];
  latestScopeAgreement: ScopeAgreementDoc | null;
  onGoToStage: (stage: number) => void;
}

const STATUS_BADGE: Record<RequirementAnalysisStatus, string> = {
  Confirmed: 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]',
  Unclear: 'bg-[#FFE0D6] text-[#8F3520] border-[#F7B9A6]',
  Missing: 'bg-[#E9DFFF] text-[#4B2E8A] border-[#CFC0F8]',
};

const PRIORITY_BADGE: Record<'High' | 'Medium' | 'Low', string> = {
  High: 'bg-[#FFE0D6] text-[#8F3520] border-[#F7B9A6]',
  Medium: 'bg-[#E9DFFF] text-[#4B2E8A] border-[#CFC0F8]',
  Low: 'bg-[#D9F0FF] text-[#124F7A] border-[#A7DCFF]',
};

export function CollaborationBriefPanel({
  project,
  profile,
  briefRecord,
  comments,
  designDnaItems,
  latestScopeAgreement,
  onGoToStage,
}: CollaborationBriefPanelProps) {
  const isClient = profile.role === 'client';
  const [activeTab, setActiveTab] = useState<'request' | 'respond' | 'living'>(
    isClient ? (briefRecord?.sharedWithClient ? 'respond' : 'living') : 'request'
  );

  // Original request form (freelancer / editor)
  const [domain, setDomain] = useState<ProjectDomain>(briefRecord?.domain || 'Website');
  const [requestText, setRequestText] = useState(briefRecord?.originalRequest || '');
  const [deadline, setDeadline] = useState(briefRecord?.deadline || '');
  const [contentResources, setContentResources] = useState(briefRecord?.contentResources || '');
  const [requestDirty, setRequestDirty] = useState(false);

  // Client response drafts
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({});
  const [responsesDirty, setResponsesDirty] = useState(false);
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});

  // Conflict controls
  const [showManualConflict, setShowManualConflict] = useState(false);
  const [conflictTopic, setConflictTopic] = useState('');
  const [conflictOrig, setConflictOrig] = useState('');
  const [conflictNew, setConflictNew] = useState('');
  const [conflictNote, setConflictNote] = useState('');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

  // Inline comment threads
  const [openCommentsFor, setOpenCommentsFor] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyOpenFor, setReplyOpenFor] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Image upload
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Busy & feedback states
  const [savingRequest, setSavingRequest] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [savingResponses, setSavingResponses] = useState(false);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Hydrate request fields from Firestore when not dirty
  useEffect(() => {
    if (!briefRecord || requestDirty) return;
    setDomain(briefRecord.domain || 'Website');
    setRequestText(briefRecord.originalRequest || '');
    setDeadline(briefRecord.deadline || '');
    setContentResources(briefRecord.contentResources || '');
  }, [briefRecord, requestDirty]);

  // Hydrate response drafts from Firestore when not dirty
  useEffect(() => {
    if (!briefRecord || responsesDirty) return;
    const next: Record<string, string> = {};
    for (const r of briefRecord.responses || []) {
      next[r.id] = r.draftAnswer || r.submittedAnswer || '';
    }
    setResponseDrafts(next);
  }, [briefRecord, responsesDirty]);

  // Auto-switch client to Questions tab when freelancer shares the brief
  useEffect(() => {
    if (isClient && briefRecord?.sharedWithClient && activeTab === 'living' && !briefRecord.responses?.some((r) => r.status === 'submitted')) {
      setActiveTab('respond');
    }
  }, [isClient, briefRecord?.sharedWithClient]);

  const briefRefs = useMemo(
    () =>
      designDnaItems.filter(
        (item) => item.kind === 'reference' && item.category === 'brief_reference'
      ),
    [designDnaItems]
  );

  // Group comments & nested replies by targetId
  const commentsTree = useMemo(() => {
    const repliesByParent: Record<string, CommentDoc[]> = {};
    const topByTarget: Record<string, CommentDoc[]> = {};
    const chronological = [...comments].reverse();
    for (const c of chronological) {
      if (isReplyTargetId(c.targetId)) {
        const pid = getReplyParentId(c.targetId);
        if (!repliesByParent[pid]) repliesByParent[pid] = [];
        repliesByParent[pid].push(c);
      } else {
        if (!topByTarget[c.targetId]) topByTarget[c.targetId] = [];
        topByTarget[c.targetId].push(c);
      }
    }
    return { topByTarget, repliesByParent };
  }, [comments]);

  const analysis = briefRecord?.analysis || null;
  const responses = briefRecord?.responses || [];
  const conflicts = briefRecord?.conflicts || [];
  const changeLog = briefRecord?.changeLog || [];

  const confirmedReqs = analysis?.requirements.filter((r) => r.status === 'Confirmed') || [];
  const unclearReqs = analysis?.requirements.filter((r) => r.status === 'Unclear') || [];
  const missingReqs = analysis?.requirements.filter((r) => r.status === 'Missing') || [];
  const submittedResponsesCount = responses.filter((r) => r.status === 'submitted').length;
  const unansweredCount = responses.filter((r) => r.status !== 'submitted').length;
  const openConflictsCount = conflicts.filter((c) => c.status === 'open').length;

  const progressPct =
    responses.length > 0 ? Math.round((submittedResponsesCount / responses.length) * 100) : 0;

  const handleLoadExample = () => {
    if (domain === 'Website') {
      setRequestText(
        'I need a modern bakery website where customers can view cakes, check prices and place orders. Delivery required in 10 days and it should look attractive and fast ASAP.'
      );
    } else {
      setRequestText(DOMAIN_CONFIGS[domain].exampleMessage);
    }
    setRequestDirty(true);
    setNotice('Sample client message loaded. Edit it freely, then save and analyze.');
  };

  const handleSaveRequest = async () => {
    setSavingRequest(true);
    setError(null);
    setNotice(null);
    try {
      await saveOriginalRequest({
        project,
        existing: briefRecord,
        domain,
        originalRequest: requestText,
        deadline,
        contentResources,
        actor: profile,
      });
      setRequestDirty(false);
      setNotice('Original client request saved to the shared project workspace.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the original request.');
    } finally {
      setSavingRequest(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (requestText.trim().length < 10) {
      setError('Please enter at least 10 characters of the original client message before analyzing.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setNotice(null);
    try {
      // Save original request first so both users always have it persisted verbatim
      await saveOriginalRequest({
        project,
        existing: briefRecord,
        domain,
        originalRequest: requestText,
        deadline,
        contentResources,
        actor: profile,
      });
      const result = await analyzeOriginalRequest({
        domain,
        message: requestText,
        userRole: profile.role,
      });
      await saveAnalysisToProject({
        project,
        existing: briefRecord
          ? {
              ...briefRecord,
              domain,
              originalRequest: requestText,
              deadline,
              contentResources,
            }
          : null,
        domain,
        originalRequest: requestText,
        analysisResult: result,
        actor: profile,
      });
      setRequestDirty(false);
      setNotice(
        `AI analysis complete: ${result.requirements.filter((r) => r.status === 'Confirmed').length} confirmed from exact quotes, ${result.requirements.filter((r) => r.status === 'Unclear').length} unclear, ${result.requirements.filter((r) => r.status === 'Missing').length} missing, and ${result.vagueTerms.length} vague word(s) flagged.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze the request right now.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleToggleShare = async (shared: boolean) => {
    if (!briefRecord) return;
    setSharingBusy(true);
    setError(null);
    setNotice(null);
    try {
      await toggleShareBriefWithClient({
        project,
        existing: briefRecord,
        shared,
        actor: profile,
      });
      setNotice(
        shared
          ? 'Shared! Your client can now view the requirements and submit answers in real time.'
          : 'Client sharing paused while you refine the analysis.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update sharing status.');
    } finally {
      setSharingBusy(false);
    }
  };

  const runConflictCheckPayload = async (draftMap: Record<string, string>) => {
    if (!briefRecord) return [];
    const clientResponses = (briefRecord.responses || [])
      .map((r) => ({
        prompt: r.prompt,
        answer: (draftMap[r.id] ?? r.submittedAnswer ?? '').trim(),
      }))
      .filter((r) => r.answer.length > 0);
    if (deadline.trim()) {
      clientResponses.push({ prompt: 'Updated target deadline', answer: deadline.trim() });
    }
    if (clientResponses.length === 0) return [];
    const res = await detectBriefConflicts({
      domain: briefRecord.domain,
      originalRequest: briefRecord.originalRequest || '',
      deadline: briefRecord.deadline || '',
      confirmedRequirements: confirmedReqs.map((r) => ({
        text: r.text,
        exactSourceQuote: r.exactSourceQuote,
      })),
      clientResponses,
    });
    return res.conflicts;
  };

  const handleSaveResponses = async (mode: 'draft' | 'submit') => {
    if (!briefRecord) return;
    setSavingResponses(true);
    setError(null);
    setNotice(null);
    try {
      let detectedConflicts: Awaited<ReturnType<typeof runConflictCheckPayload>> = [];
      if (mode === 'submit') {
        try {
          detectedConflicts = await runConflictCheckPayload(responseDrafts);
        } catch {
          // Non-fatal: still save responses even if AI conflict check is temporarily unavailable
        }
      }
      const { changedCount, reApprovalTriggered } = await saveClientBriefResponses({
        project,
        existing: briefRecord,
        draftsById: responseDrafts,
        mode,
        deadline,
        contentResources,
        detectedConflicts,
        latestScopeAgreement,
        actor: profile,
      });
      setResponsesDirty(false);
      setRequestDirty(false);

      if (mode === 'draft') {
        setNotice('Draft responses saved. Click "Submit responses" when ready to update the shared brief.');
      } else if (reApprovalTriggered) {
        setNotice(
          `Submitted ${changedCount} update(s). Because scope was previously approved, a new draft version has been opened requiring approval again from both sides.`
        );
      } else if (detectedConflicts.length > 0) {
        setNotice(
          `Submitted ${changedCount} update(s) and flagged ${detectedConflicts.length} potential conflict(s) for both sides to clarify in the Living Brief tab.`
        );
      } else {
        setNotice(
          changedCount > 0
            ? `Submitted ${changedCount} update(s). The Living Project Brief and change log are now updated for both accounts.`
            : 'No new changes to submit — everything is already saved.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your responses.');
    } finally {
      setSavingResponses(false);
    }
  };

  const handleManualConflictCheck = async () => {
    if (!briefRecord) return;
    setCheckingConflicts(true);
    setError(null);
    setNotice(null);
    try {
      const detected = await runConflictCheckPayload(responseDrafts);
      if (detected.length === 0) {
        setNotice('No direct conflicts found between the original request and submitted responses.');
      } else {
        await saveClientBriefResponses({
          project,
          existing: briefRecord,
          draftsById: responseDrafts,
          mode: 'submit',
          deadline,
          contentResources,
          detectedConflicts: detected,
          latestScopeAgreement,
          actor: profile,
        });
        setNotice(`Flagged ${detected.length} conflict(s). Review them below — neither value is auto-selected.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run conflict detection.');
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleAddManualConflict = async (e: FormEvent) => {
    e.preventDefault();
    if (!briefRecord || !conflictTopic.trim() || !conflictOrig.trim() || !conflictNew.trim()) return;
    setBusyKey('manual-conflict');
    setError(null);
    try {
      await addManualConflict({
        project,
        existing: briefRecord,
        topic: conflictTopic,
        originalValue: conflictOrig,
        newValue: conflictNew,
        explanation: conflictNote,
        actor: profile,
      });
      setConflictTopic('');
      setConflictOrig('');
      setConflictNew('');
      setConflictNote('');
      setShowManualConflict(false);
      setNotice('Conflict added for mutual clarification.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add conflict.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveConflict = async (conflictId: string) => {
    if (!briefRecord) return;
    const note = (resolutionDrafts[conflictId] || '').trim();
    if (!note) {
      setError('Enter the agreed decision before marking this conflict resolved.');
      return;
    }
    setBusyKey(`res_${conflictId}`);
    setError(null);
    try {
      const reopened = await resolveConflict({
        project,
        existing: briefRecord,
        conflictId,
        resolutionNote: note,
        latestScopeAgreement,
        actor: profile,
      });
      setResolutionDrafts((prev) => ({ ...prev, [conflictId]: '' }));
      setNotice(
        reopened
          ? 'Conflict resolved and logged. A new scope version was opened for mutual re-approval.'
          : 'Conflict marked resolved and recorded in the living brief change log.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resolve conflict.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadImage = async (file: File | null) => {
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await addDesignDnaReference({
        projectId: project.id,
        title: imageCaption.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Reference image',
        category: 'brief_reference',
        imageSource: dataUrl,
        likes: 'Client brief reference upload',
        dislikes: '',
        actor: profile,
      });
      setImageCaption('');
      setNotice('Reference image uploaded and shared with both accounts.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePostComment = async (targetId: string) => {
    const body = (commentDrafts[targetId] || '').trim();
    if (!body) return;
    setBusyKey(`cmt_${targetId}`);
    setError(null);
    try {
      await addComment({
        projectId: project.id,
        targetId,
        body,
        actor: profile,
      });
      setCommentDrafts((prev) => ({ ...prev, [targetId]: '' }));
      setOpenCommentsFor((prev) => ({ ...prev, [targetId]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePostReply = async (parentId: string) => {
    const body = (replyDrafts[parentId] || '').trim();
    if (!body) return;
    setBusyKey(`rpl_${parentId}`);
    setError(null);
    try {
      await addComment({
        projectId: project.id,
        targetId: makeReplyTargetId(parentId),
        body,
        actor: profile,
      });
      setReplyDrafts((prev) => ({ ...prev, [parentId]: '' }));
      setReplyOpenFor(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post reply.');
    } finally {
      setBusyKey(null);
    }
  };

  const renderCommentThread = (targetId: string, label: string) => {
    const threadComments = commentsTree.topByTarget[targetId] || [];
    const totalCount = threadComments.reduce(
      (sum, c) => sum + 1 + (commentsTree.repliesByParent[c.id]?.length || 0),
      0
    );
    const isOpen = Boolean(openCommentsFor[targetId]);

    return (
      <div className="pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setOpenCommentsFor((prev) => ({ ...prev, [targetId]: !prev[targetId] }))}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4B2E8A] hover:underline cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {totalCount > 0 ? `${totalCount} comment${totalCount === 1 ? '' : 's'}` : 'Add comment'}
          {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {isOpen && (
          <div className="mt-2.5 space-y-2.5 bg-[#FFF9F2]/70 border border-slate-200/80 rounded-xl p-3">
            {threadComments.length === 0 ? (
              <p className="text-[11px] text-[#55526B]">
                Start a thread on &ldquo;{label.slice(0, 50)}&rdquo;.
              </p>
            ) : (
              threadComments.map((c) => {
                const replies = commentsTree.repliesByParent[c.id] || [];
                return (
                  <div key={c.id} className="space-y-1.5">
                    <div
                      className={`rounded-lg px-3 py-2 text-xs border ${
                        c.authorRole === 'client'
                          ? 'bg-[#DDF4E7]/45 border-[#B2E3C7]/70'
                          : 'bg-[#E9DFFF]/45 border-[#CFC0F8]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#55526B] mb-0.5">
                        <span className="font-semibold text-[#1D1B2A]">
                          {c.authorName}{' '}
                          <span className="capitalize font-normal text-[#55526B]">({c.authorRole})</span>
                        </span>
                        <span>{formatTimestamp(c.createdAt)}</span>
                      </div>
                      <p className="text-[#1D1B2A] whitespace-pre-wrap">{c.body}</p>
                      <button
                        type="button"
                        onClick={() => setReplyOpenFor((prev) => (prev === c.id ? null : c.id))}
                        className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#4B2E8A] hover:underline cursor-pointer"
                      >
                        <Reply className="w-3 h-3" />
                        Reply
                      </button>
                    </div>

                    {replies.length > 0 && (
                      <div className="ml-4 pl-2.5 border-l-2 border-slate-200 space-y-1.5">
                        {replies.map((r) => (
                          <div
                            key={r.id}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] border ${
                              r.authorRole === 'client'
                                ? 'bg-[#DDF4E7]/30 border-[#B2E3C7]/60'
                                : 'bg-[#E9DFFF]/30 border-[#CFC0F8]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] text-[#55526B]">
                              <span className="font-semibold text-[#1D1B2A]">
                                {r.authorName} ({r.authorRole})
                              </span>
                              <span>{formatTimestamp(r.createdAt)}</span>
                            </div>
                            <p className="text-[#1D1B2A] whitespace-pre-wrap">{r.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {replyOpenFor === c.id && (
                      <div className="ml-4 flex gap-1.5">
                        <input
                          type="text"
                          value={replyDrafts[c.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handlePostReply(c.id);
                            }
                          }}
                          placeholder={`Reply to ${c.authorName}...`}
                          className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#5B3DF5]"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `rpl_${c.id}` || !(replyDrafts[c.id] || '').trim()}
                          onClick={() => void handlePostReply(c.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#5B3DF5] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {busyKey === `rpl_${c.id}` ? '...' : 'Reply'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={commentDrafts[targetId] || ''}
                onChange={(e) =>
                  setCommentDrafts((prev) => ({ ...prev, [targetId]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handlePostComment(targetId);
                  }
                }}
                placeholder="Write a comment or clarification..."
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#5B3DF5]"
              />
              <button
                type="button"
                disabled={busyKey === `cmt_${targetId}` || !(commentDrafts[targetId] || '').trim()}
                onClick={() => void handlePostComment(targetId)}
                className="px-3 py-1.5 rounded-lg bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {busyKey === `cmt_${targetId}` ? '...' : 'Post'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Shared Brief Collaboration Header */}
      <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A]">
              Shared Collaboration Brief &middot; {briefRecord?.domain || domain}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A]">
              Original Request, AI Analysis &amp; Living Brief
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] max-w-2xl leading-relaxed">
              Every requirement, quote, vague word, client answer, conflict, and comment is saved live to your shared project workspace for both accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isClient && briefRecord?.analysis && (
              <button
                type="button"
                disabled={sharingBusy}
                onClick={() => void handleToggleShare(!briefRecord.sharedWithClient)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
                  briefRecord.sharedWithClient
                    ? 'bg-[#DDF4E7] text-[#165A38] border border-[#B2E3C7]'
                    : 'btn-gradient-mint text-white'
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                {sharingBusy
                  ? 'Updating...'
                  : briefRecord.sharedWithClient
                    ? 'Shared with client'
                    : 'Share brief with client'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onGoToStage(7)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-xs font-semibold cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Final Approval &amp; PDF
            </button>
          </div>
        </div>

        {/* Live Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="rounded-xl bg-[#DDF4E7]/65 border border-[#B2E3C7]/80 px-3 py-2">
            <div className="text-[#165A38] font-medium">Confirmed</div>
            <div className="font-bold text-[#1D1B2A] text-base tabular-nums">{confirmedReqs.length}</div>
          </div>
          <div className="rounded-xl bg-[#FFE0D6]/65 border border-[#F7B9A6]/80 px-3 py-2">
            <div className="text-[#8F3520] font-medium">Unclear</div>
            <div className="font-bold text-[#1D1B2A] text-base tabular-nums">{unclearReqs.length}</div>
          </div>
          <div className="rounded-xl bg-[#E9DFFF]/65 border border-[#CFC0F8]/80 px-3 py-2">
            <div className="text-[#4B2E8A] font-medium">Missing</div>
            <div className="font-bold text-[#1D1B2A] text-base tabular-nums">{missingReqs.length}</div>
          </div>
          <div className="rounded-xl bg-[#D9F0FF]/65 border border-[#A7DCFF]/80 px-3 py-2">
            <div className="text-[#124F7A] font-medium">Client Answers</div>
            <div className="font-bold text-[#1D1B2A] text-base tabular-nums">
              {submittedResponsesCount}/{responses.length}
            </div>
          </div>
          <div
            className={`rounded-xl border px-3 py-2 ${
              openConflictsCount > 0
                ? 'bg-amber-50 border-amber-300'
                : 'bg-[#FFF9F2] border-slate-200'
            }`}
          >
            <div className={openConflictsCount > 0 ? 'text-amber-800 font-medium' : 'text-[#55526B] font-medium'}>
              Open Conflicts
            </div>
            <div className="font-bold text-[#1D1B2A] text-base tabular-nums">{openConflictsCount}</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
              activeTab === 'request'
                ? 'bg-[#E9DFFF] text-[#4B2E8A] border-[#CFC0F8]'
                : 'bg-white text-[#55526B] border-slate-200 hover:text-[#1D1B2A]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            1. Original Request &amp; AI Analysis
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('respond')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
              activeTab === 'respond'
                ? 'bg-[#D9F0FF] text-[#124F7A] border-[#A7DCFF]'
                : 'bg-white text-[#55526B] border-slate-200 hover:text-[#1D1B2A]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            2. Questions &amp; Client Responses
            {unansweredCount > 0 && (
              <span className="text-[10px] font-mono bg-white text-[#124F7A] px-1.5 rounded-full border border-[#A7DCFF]">
                {unansweredCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('living')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
              activeTab === 'living'
                ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                : 'bg-white text-[#55526B] border-slate-200 hover:text-[#1D1B2A]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            3. Living Brief &amp; Conflicts
            {openConflictsCount > 0 && (
              <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 rounded-full border border-amber-300">
                {openConflictsCount}
              </span>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 text-xs text-[#165A38] bg-[#DDF4E7]/75 border border-[#B2E3C7] rounded-xl px-4 py-3">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}
      </section>

      {/* TAB 1: Original Request & AI Analysis */}
      {activeTab === 'request' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Original Client Request (ALWAYS visible alongside analysis) */}
          <section className="lg:col-span-5 card-saas border border-[#FFE0D6] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Original Client Request
                </h3>
                <p className="text-[11px] text-[#55526B]">
                  {isClient
                    ? 'The verbatim message used to analyze your project.'
                    : 'Paste the exact message received from your client.'}
                </p>
              </div>
              {!isClient && (
                <button
                  type="button"
                  onClick={handleLoadExample}
                  className="text-[11px] font-semibold text-[#8F3520] bg-[#FFE0D6] hover:bg-[#FBD1C3] px-2.5 py-1 rounded-lg cursor-pointer shrink-0"
                >
                  Load example
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1B2A] mb-1.5">
                Project domain
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DOMAIN_LIST.map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={isClient}
                    onClick={() => {
                      setDomain(d);
                      setRequestDirty(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      domain === d
                        ? 'bg-[#5B3DF5] text-white border-[#5B3DF5]'
                        : 'bg-[#FFF9F2] text-[#55526B] border-slate-200 hover:border-[#CFC0F8]'
                    } ${isClient ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1B2A] mb-1.5">
                Original client message (kept verbatim)
              </label>
              <textarea
                rows={6}
                disabled={isClient}
                value={requestText}
                onChange={(e) => {
                  setRequestText(e.target.value);
                  setRequestDirty(true);
                }}
                placeholder='e.g., "I need a modern bakery website where customers can view cakes, check prices and place orders."'
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] disabled:bg-slate-50 disabled:text-[#1D1B2A] resize-y"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1D1B2A] mb-1">
                  Target deadline (optional)
                </label>
                <input
                  type="text"
                  disabled={isClient}
                  value={deadline}
                  onChange={(e) => {
                    setDeadline(e.target.value);
                    setRequestDirty(true);
                  }}
                  placeholder="e.g., Delivery in 10 days"
                  className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1D1B2A] mb-1">
                  Content &amp; resources
                </label>
                <input
                  type="text"
                  disabled={isClient}
                  value={contentResources}
                  onChange={(e) => {
                    setContentResources(e.target.value);
                    setRequestDirty(true);
                  }}
                  placeholder="e.g., Client sends logo & cake photos"
                  className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
                />
              </div>
            </div>

            {briefRecord?.originalRequestAt && (
              <div className="text-[11px] text-[#55526B] flex items-center gap-1.5">
                <Clock className="w-3 h-3" />
                Saved by <strong className="text-[#1D1B2A]">{briefRecord.originalRequestByName}</strong> &middot;{' '}
                {new Date(briefRecord.originalRequestAt).toLocaleString()}
              </div>
            )}

            {!isClient && (
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingRequest || analyzing || requestText.trim().length < 10}
                  onClick={() => void handleSaveRequest()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-[#FFF9F2] text-[#1D1B2A] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingRequest ? 'Saving...' : 'Save request'}
                </button>
                <button
                  type="button"
                  disabled={analyzing || requestText.trim().length < 10}
                  onClick={() => void handleRunAnalysis()}
                  className="btn-gradient-primary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing request...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {analysis ? 'Re-run AI Analysis' : 'Analyze with AI'}
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Right: Structured AI Requirement Analysis */}
          <section className="lg:col-span-7 space-y-4">
            {!analysis && !analyzing && (
              <div className="card-saas border border-dashed border-[#CFC0F8] bg-[#E9DFFF]/20 rounded-2xl p-8 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  No AI analysis yet
                </h3>
                <p className="text-sm text-[#55526B] max-w-md mx-auto">
                  {isClient
                    ? 'Once your freelancer analyzes the original request and shares it, every requirement and question will appear here.'
                    : 'Enter the client message on the left and click "Analyze with AI" to extract confirmed quotes, vague words, missing details, and clarification questions.'}
                </p>
              </div>
            )}

            {analyzing && (
              <div className="card-saas border border-[#CFC0F8] rounded-2xl p-6 space-y-3 animate-pulse">
                <div className="h-4 w-1/3 bg-[#E9DFFF] rounded" />
                <div className="h-3 w-full bg-slate-100 rounded" />
                <div className="h-3 w-4/5 bg-slate-100 rounded" />
                <div className="h-16 w-full bg-[#FFF9F2] rounded-xl" />
              </div>
            )}

            {analysis && !analyzing && (
              <>
                <div className="card-saas border border-slate-200/80 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                        Analyzed Requirements ({analysis.requirements.length})
                      </h3>
                      <p className="text-[11px] text-[#55526B]">
                        Only client-stated items with verified exact quotes are marked <strong>Confirmed</strong>. AI-suggested items are never auto-confirmed.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono bg-[#DDF4E7] text-[#165A38] border border-[#B2E3C7] px-2.5 py-1 rounded-full">
                      {analysis.verificationStats.verifiedQuotes} verified quote(s)
                    </span>
                  </div>

                  <div className="space-y-3">
                    {analysis.requirements.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="font-semibold text-sm text-[#1D1B2A] leading-snug flex-1">
                            {req.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_BADGE[req.status]}`}
                            >
                              {req.status}
                            </span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-[#55526B]">
                              {req.source}
                            </span>
                          </div>
                        </div>

                        {req.exactSourceQuote && (
                          <div
                            className={`rounded-lg px-3 py-2 text-xs flex items-start gap-2 border ${
                              req.quoteVerified
                                ? 'bg-[#DDF4E7]/40 border-[#B2E3C7]/70 text-[#165A38]'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            <Quote className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              &ldquo;{req.exactSourceQuote}&rdquo;{' '}
                              <span className="font-semibold">
                                ({req.quoteVerified ? 'exact match verified' : 'quote unverified'})
                              </span>
                            </span>
                          </div>
                        )}

                        {req.suggestedQuestion && (
                          <p className="text-xs text-[#4B2E8A] bg-[#E9DFFF]/35 border border-[#CFC0F8]/60 rounded-lg px-3 py-2">
                            <strong>Question:</strong> {req.suggestedQuestion}
                          </p>
                        )}

                        {renderCommentThread(`briefreq:${req.id}`, req.text)}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Vague Words Flagged */}
                {analysis.vagueTerms.length > 0 && (
                  <div className="card-saas border border-[#F7B9A6] rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#8F3520]" />
                      <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                        Vague Words Flagged ({analysis.vagueTerms.length})
                      </h3>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {analysis.vagueTerms.map((vt, idx) => (
                        <div
                          key={`${vt.term}_${idx}`}
                          className="rounded-xl bg-[#FFE0D6]/35 border border-[#F7B9A6]/70 p-3 text-xs space-y-1"
                        >
                          <div className="font-bold text-[#8F3520]">&ldquo;{vt.term}&rdquo;</div>
                          <p className="text-[#55526B]">{vt.issue}</p>
                          <p className="text-[#1D1B2A]">
                            <strong>Ask instead:</strong> {vt.suggestedClarification}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!isClient && !briefRecord?.sharedWithClient && (
                  <div className="rounded-2xl bg-[#DDF4E7]/60 border border-[#B2E3C7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-[#165A38]">
                      <strong>Ready to collaborate?</strong> Share this analyzed brief so your client can answer the clarification questions and confirm details.
                    </div>
                    <button
                      type="button"
                      disabled={sharingBusy}
                      onClick={() => void handleToggleShare(true)}
                      className="btn-gradient-mint inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share with client
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Client Questions & Responses */}
      {activeTab === 'respond' && (
        <div className="space-y-5">
          {isClient && !briefRecord?.sharedWithClient ? (
            <section className="card-saas border border-dashed border-[#A7DCFF] bg-[#D9F0FF]/25 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                Waiting for freelancer to share questions
              </h3>
              <p className="text-sm text-[#55526B] max-w-md mx-auto">
                Your freelancer is preparing the analyzed brief from your original request. Meanwhile, you can fill out your website category details or chat directly.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onGoToStage(2)}
                  className="btn-gradient-mint px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
                >
                  Open category form
                </button>
                <button
                  type="button"
                  onClick={() => onGoToStage(6)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-[#1D1B2A] text-xs font-semibold cursor-pointer"
                >
                  Open project chat
                </button>
              </div>
            </section>
          ) : responses.length === 0 ? (
            <section className="card-saas border border-dashed border-slate-300 bg-[#FFF9F2] rounded-2xl p-8 text-center text-sm text-[#55526B]">
              Run AI Requirement Analysis in Tab 1 first to generate clarification questions and missing items.
            </section>
          ) : (
            <>
              <section className="card-saas border border-[#A7DCFF] rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                      Clarification Questions &amp; Missing Details
                    </h3>
                    <p className="text-xs text-[#55526B]">
                      {isClient
                        ? 'Save drafts anytime, edit before submitting, and click Submit to update the shared Living Brief.'
                        : 'Live answers submitted by the client. You can reply with comments or check for conflicts.'}
                    </p>
                  </div>
                  <div className="w-full sm:w-44 space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold text-[#124F7A]">
                      <span>Progress</span>
                      <span className="tabular-nums">{progressPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#D9F0FF] overflow-hidden">
                      <div
                        className="h-full bg-[#1468A3] rounded-full transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Deadline & Content Resources quick update */}
                <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#FFF9F2] border border-slate-200/80">
                  <div>
                    <label className="block text-[11px] font-bold text-[#1D1B2A] mb-1">
                      Target deadline / delivery timeline
                    </label>
                    <input
                      type="text"
                      value={deadline}
                      onChange={(e) => {
                        setDeadline(e.target.value);
                        setRequestDirty(true);
                        setResponsesDirty(true);
                      }}
                      placeholder="e.g., Delivery required in 20 days"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1468A3]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#1D1B2A] mb-1">
                      Content &amp; resources you will provide
                    </label>
                    <input
                      type="text"
                      value={contentResources}
                      onChange={(e) => {
                        setContentResources(e.target.value);
                        setRequestDirty(true);
                        setResponsesDirty(true);
                      }}
                      placeholder="e.g., Product photos, prices CSV, brand logo"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1468A3]"
                    />
                  </div>
                </div>

                <div className="space-y-3.5">
                  {responses.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        item.status === 'submitted'
                          ? 'bg-[#DDF4E7]/20 border-[#B2E3C7]'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${PRIORITY_BADGE[item.priority]}`}
                            >
                              {item.priority}
                            </span>
                            <span className="text-[10px] font-medium uppercase tracking-wider text-[#55526B]">
                              {item.kind}
                            </span>
                            {item.status === 'submitted' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#165A38] bg-[#DDF4E7] px-2 py-0.5 rounded-full">
                                <Check className="w-2.5 h-2.5" />
                                Submitted
                              </span>
                            )}
                            {item.status === 'draft' && (
                              <span className="text-[10px] font-semibold text-[#124F7A] bg-[#D9F0FF] px-2 py-0.5 rounded-full">
                                Draft
                              </span>
                            )}
                          </div>
                          <p className="font-semibold text-sm text-[#1D1B2A]">{item.prompt}</p>
                        </div>
                      </div>

                      {item.suggestedOptions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.suggestedOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setResponseDrafts((prev) => ({ ...prev, [item.id]: opt }));
                                setResponsesDirty(true);
                              }}
                              className="text-[11px] px-2.5 py-1 rounded-full bg-[#FFF9F2] hover:bg-[#D9F0FF] border border-slate-200 text-[#1D1B2A] cursor-pointer transition-colors"
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={responseDrafts[item.id] ?? ''}
                        onChange={(e) => {
                          setResponseDrafts((prev) => ({ ...prev, [item.id]: e.target.value }));
                          setResponsesDirty(true);
                        }}
                        placeholder="Write your answer or missing detail here..."
                        className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#1468A3] resize-y"
                      />

                      {item.submittedAnswer && item.updatedAt && (
                        <div className="text-[11px] text-[#55526B]">
                          Last submitted by <strong className="text-[#1D1B2A]">{item.updatedByName}</strong> &middot;{' '}
                          {new Date(item.updatedAt).toLocaleString()}
                        </div>
                      )}

                      {item.previousAnswers.length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedHistory((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#55526B] hover:text-[#1D1B2A] cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            Previous answers ({item.previousAnswers.length})
                          </button>
                          {expandedHistory[item.id] && (
                            <div className="mt-1.5 space-y-1.5 pl-3 border-l-2 border-slate-200">
                              {item.previousAnswers.map((prev, i) => (
                                <div key={i} className="text-[11px] text-[#55526B]">
                                  <span className="line-through text-slate-500">{prev.value}</span>{' '}
                                  <span>
                                    ({prev.submittedByName}, {new Date(prev.submittedAt).toLocaleString()})
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {renderCommentThread(`briefq:${item.id}`, item.prompt)}
                    </div>
                  ))}
                </div>

                {/* Sticky submit controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={savingResponses}
                    onClick={() => void handleSaveResponses('draft')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-[#FFF9F2] text-[#1D1B2A] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save draft
                  </button>
                  <button
                    type="button"
                    disabled={savingResponses}
                    onClick={() => void handleSaveResponses('submit')}
                    className="btn-gradient-mint inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {savingResponses ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Submitting &amp; checking conflicts...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Submit responses &amp; update brief
                      </>
                    )}
                  </button>
                </div>
              </section>

              {/* Reference Images Upload */}
              <section className="card-saas border border-[#CFC0F8]/70 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                      Reference Images ({briefRefs.length})
                    </h3>
                    <p className="text-[11px] text-[#55526B]">
                      Upload inspiration screenshots, sketches, or sample product photos synced live for both accounts.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={imageCaption}
                      onChange={(e) => setImageCaption(e.target.value)}
                      placeholder="Short label (optional)"
                      className="px-3 py-1.5 text-xs bg-[#FFF9F2] border border-slate-200 rounded-lg"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUploadImage(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9DFFF] hover:bg-[#DDD0FD] text-[#4B2E8A] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {uploadingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                      {uploadingImage ? 'Uploading...' : 'Upload image'}
                    </button>
                  </div>
                </div>

                {briefRefs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {briefRefs.map((ref) => (
                      <div key={ref.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                        <img
                          src={ref.imageSource}
                          alt={ref.title}
                          className="w-full h-28 object-cover"
                        />
                        <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                          <span className="truncate font-medium text-[#1D1B2A]">{ref.title}</span>
                          <button
                            type="button"
                            onClick={() => void deleteDesignDnaReference(project.id, ref.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                            title="Remove image"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 3: Living Project Brief & Conflicts */}
      {activeTab === 'living' && (
        <div className="space-y-6">
          {/* Conflict Detection Card */}
          <section className="card-saas border border-amber-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                    Conflict Detection ({openConflictsCount} open)
                  </h3>
                  <p className="text-[11px] text-[#55526B]">
                    Flags contradicting facts (e.g. 10 days vs 20 days). Neither value is chosen automatically.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {briefRecord && (
                  <>
                    <button
                      type="button"
                      disabled={checkingConflicts}
                      onClick={() => void handleManualConflictCheck()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {checkingConflicts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      {checkingConflicts ? 'Checking...' : 'Check for conflicts'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowManualConflict((p) => !p)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-[#1D1B2A] text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Flag conflict
                    </button>
                  </>
                )}
              </div>
            </div>

            {showManualConflict && (
              <form
                onSubmit={handleAddManualConflict}
                className="rounded-xl bg-[#FFF9F2] border border-amber-200 p-4 grid sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  value={conflictTopic}
                  onChange={(e) => setConflictTopic(e.target.value)}
                  placeholder="Topic (e.g., Delivery timeline)"
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={conflictNote}
                  onChange={(e) => setConflictNote(e.target.value)}
                  placeholder="Short note (optional)"
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={conflictOrig}
                  onChange={(e) => setConflictOrig(e.target.value)}
                  placeholder="Original value (e.g., 10 days)"
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={conflictNew}
                  onChange={(e) => setConflictNew(e.target.value)}
                  placeholder="Conflicting response (e.g., 20 days)"
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualConflict(false)}
                    className="px-3 py-1.5 text-xs text-[#55526B] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyKey === 'manual-conflict'}
                    className="px-4 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save conflict
                  </button>
                </div>
              </form>
            )}

            {conflicts.length === 0 ? (
              <p className="text-xs text-[#55526B]">
                No conflicts flagged. When client responses contradict the original request, they appear here for both users to clarify.
              </p>
            ) : (
              <div className="space-y-3">
                {conflicts.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-4 space-y-2.5 ${
                      c.status === 'open'
                        ? 'bg-amber-50/70 border-amber-300'
                        : 'bg-[#DDF4E7]/30 border-[#B2E3C7]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#1D1B2A]">{c.topic}</span>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                          c.status === 'open'
                            ? 'bg-amber-200 text-amber-900'
                            : 'bg-[#DDF4E7] text-[#165A38]'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                        <div className="text-[10px] font-semibold uppercase text-[#55526B]">
                          {c.originalSource || 'Original request'}
                        </div>
                        <div className="font-semibold text-[#1D1B2A] mt-0.5">{c.originalValue}</div>
                      </div>
                      <div className="rounded-lg bg-white border border-amber-200 p-2.5">
                        <div className="text-[10px] font-semibold uppercase text-amber-800">
                          {c.newSource || 'Client response'}
                        </div>
                        <div className="font-semibold text-[#1D1B2A] mt-0.5">{c.newValue}</div>
                      </div>
                    </div>
                    <p className="text-xs text-[#55526B]">{c.clarificationPrompt || c.explanation}</p>

                    {c.status === 'resolved' ? (
                      <div className="text-xs text-[#165A38] bg-white/80 rounded-lg p-2.5 border border-[#B2E3C7]">
                        <strong>Agreed decision:</strong> {c.resolutionNote}{' '}
                        <span className="text-[#55526B]">
                          ({c.resolvedByName}, {new Date(c.resolvedAt).toLocaleString()})
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={resolutionDrafts[c.id] || ''}
                          onChange={(e) =>
                            setResolutionDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          placeholder="Enter the final value both sides agree on..."
                          className="flex-1 px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `res_${c.id}`}
                          onClick={() => void handleResolveConflict(c.id)}
                          className="px-4 py-2 rounded-lg bg-[#16794B] text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Mark resolved
                        </button>
                      </div>
                    )}

                    {renderCommentThread(`conflict:${c.id}`, c.topic)}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Living Project Brief Summary */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 card-saas border border-[#B2E3C7] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Living Project Brief
                </h3>
                <button
                  type="button"
                  onClick={() => onGoToStage(7)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#165A38] hover:underline cursor-pointer"
                >
                  Approve &amp; export PDF <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#FFF9F2] border border-slate-200/80 p-3.5">
                  <div className="font-bold text-[#1D1B2A] mb-1">Original Client Request</div>
                  <p className="text-[#55526B] whitespace-pre-wrap">
                    {briefRecord?.originalRequest || 'No original request saved yet.'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#DDF4E7]/45 border border-[#B2E3C7] p-3.5 space-y-1.5">
                  <div className="font-bold text-[#165A38]">
                    Confirmed Requirements ({confirmedReqs.length})
                  </div>
                  {confirmedReqs.length === 0 ? (
                    <p className="text-[#55526B]">No confirmed requirements yet.</p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1 text-[#1D1B2A]">
                      {confirmedReqs.map((r) => (
                        <li key={r.id}>{r.text}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-[#FFE0D6]/40 border border-[#F7B9A6] p-3.5 space-y-1.5">
                  <div className="font-bold text-[#8F3520]">
                    Still Unclear or Missing ({unclearReqs.length + missingReqs.length})
                  </div>
                  {unclearReqs.length + missingReqs.length === 0 ? (
                    <p className="text-[#55526B]">Every analyzed requirement is confirmed.</p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1 text-[#1D1B2A]">
                      {[...unclearReqs, ...missingReqs].map((r) => (
                        <li key={r.id}>
                          <span className="font-semibold">[{r.status}]</span> {r.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-[#E9DFFF]/40 border border-[#CFC0F8] p-3.5 space-y-1.5">
                  <div className="font-bold text-[#4B2E8A]">
                    Unresolved Questions ({unansweredCount})
                  </div>
                  {unansweredCount === 0 ? (
                    <p className="text-[#55526B]">All clarification questions have been answered.</p>
                  ) : (
                    <ul className="list-disc pl-4 space-y-1 text-[#1D1B2A]">
                      {responses
                        .filter((r) => r.status !== 'submitted')
                        .map((r) => (
                          <li key={r.id}>{r.prompt}</li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            {/* Change Log */}
            <section className="lg:col-span-5 card-saas border border-slate-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#4B2E8A]" />
                <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                  What Changed ({changeLog.length})
                </h3>
              </div>
              {changeLog.length === 0 ? (
                <p className="text-xs text-[#55526B]">
                  Every update preserves the previous value here so nothing is silently overwritten.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {changeLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#FFF9F2] border border-slate-200/80 p-3 text-[11px] space-y-1"
                    >
                      <div className="font-bold text-[#1D1B2A]">{entry.itemLabel}</div>
                      <div className="text-slate-500 line-through">{entry.previousValue}</div>
                      <div className="text-[#165A38] font-medium">&rarr; {entry.newValue}</div>
                      <div className="text-[10px] text-[#55526B]">
                        {entry.changedByName} ({entry.changedByRole}) &middot;{' '}
                        {new Date(entry.changedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
