import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  MessageSquare,
  Plus,
  Reply,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  getReplyParentId,
  isReplyTargetId,
  makeReplyTargetId,
} from '../../config/requirementForms';
import {
  addComment,
  addRequirement,
  deleteRequirement,
  sendChatMessage,
  updateRequirementApproval,
} from '../../lib/briefService';
import { formatTimestamp } from '../../lib/validation';
import type {
  ApprovalState,
  CommentDoc,
  MessageDoc,
  ProjectDoc,
  RequirementDoc,
  UserProfile,
} from '../../types';

interface RequirementsCollabPanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  requirements: RequirementDoc[];
  comments: CommentDoc[];
  messages: MessageDoc[];
}

function approvalBadge(state: ApprovalState) {
  if (state === 'approved') return 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]';
  if (state === 'rejected') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-[#FFF9F2] text-[#55526B] border-slate-200';
}

export function RequirementsCollabPanel({
  project,
  profile,
  requirements,
  comments,
  messages,
}: RequirementsCollabPanelProps) {
  const isClient = profile.role === 'client';

  // Requirements form
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetail, setReqDetail] = useState('');
  const [addingReq, setAddingReq] = useState(false);

  // Comments form
  const [commentTarget, setCommentTarget] = useState('general');
  const [commentBody, setCommentBody] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [replyOpenFor, setReplyOpenFor] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyFor, setSendingReplyFor] = useState<string | null>(null);

  // Chat form
  const [chatBody, setChatBody] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const handleAddReq = async (e: FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim()) return;
    setAddingReq(true);
    setError(null);
    try {
      await addRequirement({
        projectId: project.id,
        title: reqTitle,
        detail: reqDetail,
        reason: '',
        source: profile.role,
        status: project.scopeLocked ? 'scope_change' : 'pending',
        scopeVersion: project.scopeVersion || 1,
        actor: profile,
      });
      setReqTitle('');
      setReqDetail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add requirement.');
    } finally {
      setAddingReq(false);
    }
  };

  const handleApproval = async (req: RequirementDoc, approval: ApprovalState) => {
    setError(null);
    try {
      await updateRequirementApproval({
        projectId: project.id,
        req,
        approval,
        actor: profile,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your approval.');
    }
  };

  const handleDeleteReq = async (reqId: string) => {
    setError(null);
    try {
      await deleteRequirement(project.id, reqId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove requirement.');
    }
  };

  const handleSendComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setSendingComment(true);
    setError(null);
    try {
      await addComment({
        projectId: project.id,
        targetId: commentTarget,
        body: commentBody,
        actor: profile,
      });
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleSendReply = async (parentId: string) => {
    const body = (replyDrafts[parentId] || '').trim();
    if (!body) return;
    setSendingReplyFor(parentId);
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
      setError(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setSendingReplyFor(null);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatBody.trim()) return;
    setSendingChat(true);
    setError(null);
    try {
      await sendChatMessage({
        projectId: project.id,
        body: chatBody,
        actor: profile,
      });
      setChatBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSendingChat(false);
    }
  };

  const bothApprovedCount = requirements.filter(
    (r) => r.clientApproval === 'approved' && r.freelancerApproval === 'approved'
  ).length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Requirements Checklist */}
        <section className="lg:col-span-7 card-saas border border-[#A7DCFF]/80 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center shrink-0">
                <CheckSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#124F7A]">
                  Stage 6 · Shared Checklist
                </p>
                <h2 className="font-display text-xl font-bold text-[#1D1B2A]">
                  Requirements &amp; Approvals
                </h2>
              </div>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#DDF4E7] text-[#165A38] border border-[#B2E3C7] tabular-nums">
              {bothApprovedCount}/{requirements.length} agreed by both
            </span>
          </div>

          <form
            onSubmit={handleAddReq}
            className="rounded-xl bg-[#D9F0FF]/30 border border-[#A7DCFF]/70 p-4 space-y-2.5"
          >
            <input
              type="text"
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder="Add a website requirement (e.g., Mobile menu with prices)"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#1468A3]"
            />
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={reqDetail}
                onChange={(e) => setReqDetail(e.target.value)}
                placeholder="Short detail or note (optional)"
                className="flex-1 px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#1468A3]"
              />
              <button
                type="submit"
                disabled={addingReq || !reqTitle.trim()}
                className="btn-gradient-sky inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {addingReq ? 'Adding...' : 'Add requirement'}
              </button>
            </div>
          </form>

          {requirements.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#FFF9F2] p-6 text-center text-sm text-[#55526B]">
              No requirements listed yet. Add your first item above or approve suggestions from Stage 5 AI Brief Intelligence.
            </div>
          ) : (
            <div className="space-y-3">
              {requirements.map((req) => {
                const myApproval = isClient ? req.clientApproval : req.freelancerApproval;
                const agreed =
                  req.clientApproval === 'approved' && req.freelancerApproval === 'approved';
                return (
                  <div
                    key={req.id}
                    className={`rounded-xl border p-4 space-y-3 transition-colors ${
                      agreed
                        ? 'bg-[#DDF4E7]/25 border-[#B2E3C7]'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#1D1B2A]">
                            {req.title}
                          </span>
                          {req.source === 'ai_suggested' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E9DFFF] text-[#4B2E8A]">
                              <Sparkles className="w-2.5 h-2.5" />
                              AI suggestion
                            </span>
                          )}
                          {req.status === 'scope_change' && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFE0D6] text-[#8F3520]">
                              Post-lock item
                            </span>
                          )}
                        </div>
                        {req.detail && (
                          <p className="text-xs text-[#55526B] leading-relaxed">{req.detail}</p>
                        )}
                        {req.reason && (
                          <p className="text-[11px] text-[#4B2E8A]">
                            Why: {req.reason}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteReq(req.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded-lg cursor-pointer shrink-0"
                        title="Remove requirement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full border font-semibold capitalize ${approvalBadge(req.clientApproval)}`}
                        >
                          Client: {req.clientApproval}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border font-semibold capitalize ${approvalBadge(req.freelancerApproval)}`}
                        >
                          Freelancer: {req.freelancerApproval}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApproval(req, 'approved')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border cursor-pointer ${
                            myApproval === 'approved'
                              ? 'bg-[#16794B] text-white border-[#16794B]'
                              : 'bg-white text-[#165A38] border-[#B2E3C7] hover:bg-[#DDF4E7]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproval(req, 'rejected')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border cursor-pointer ${
                            myApproval === 'rejected'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                          }`}
                        >
                          <X className="w-3 h-3" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Chat + Comments */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Workspace Chat */}
          <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 bg-[#E9DFFF]/45 border-b border-[#CFC0F8]/60 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white text-[#4B2E8A] flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-[#1D1B2A]">Workspace Chat</h3>
                <p className="text-[11px] text-[#55526B]">
                  Live conversation between client and freelancer
                </p>
              </div>
            </div>

            <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-[#FFF9F2]/50">
              {messages.length === 0 ? (
                <p className="text-xs text-[#55526B] text-center py-6">
                  No messages yet. Say hello or ask a quick question to get started.
                </p>
              ) : (
                messages.map((msg) => {
                  const isClientMsg = msg.senderRole === 'client';
                  const isMine = msg.senderUid === profile.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                          isClientMsg
                            ? 'bg-[#DDF4E7] border-[#B2E3C7] text-[#1D1B2A]'
                            : 'bg-[#E9DFFF] border-[#CFC0F8] text-[#1D1B2A]'
                        }`}
                      >
                        <div className="font-bold text-[10px] uppercase tracking-wider mb-0.5 text-[#55526B]">
                          {msg.senderName} &middot; {msg.senderRole}
                        </div>
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                      </div>
                      <span className="text-[10px] text-[#55526B] mt-1 px-1">
                        {formatTimestamp(msg.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSendChat} className="p-3 bg-white border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 px-3.5 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl focus:outline-none focus:border-[#5B3DF5]"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatBody.trim()}
                className="btn-gradient-primary px-3.5 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0 inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </section>

          {/* Contextual Comments */}
          <section className="card-saas border border-[#F7B9A6]/70 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="font-display font-bold text-base text-[#1D1B2A]">
                Clarification Comments
              </h3>
              <p className="text-[11px] text-[#55526B]">
                Tie notes directly to the project or a specific requirement.
              </p>
            </div>

            <form onSubmit={handleSendComment} className="space-y-2.5">
              <select
                value={commentTarget}
                onChange={(e) => setCommentTarget(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FFF9F2] border border-slate-200 rounded-xl cursor-pointer"
              >
                <option value="general">Topic: General project</option>
                {requirements.map((r) => (
                  <option key={r.id} value={r.id}>
                    Requirement: {r.title}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Add a comment or question..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#8F3520]"
                />
                <button
                  type="submit"
                  disabled={sendingComment || !commentBody.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#FFE0D6] text-[#8F3520] hover:bg-[#FBD1C3] text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                >
                  Post
                </button>
              </div>
            </form>

            {(() => {
              const topLevelComments = comments.filter((c) => !isReplyTargetId(c.targetId));
              const repliesByParent: Record<string, CommentDoc[]> = {};
              for (const c of [...comments].reverse()) {
                if (isReplyTargetId(c.targetId)) {
                  const pid = getReplyParentId(c.targetId);
                  if (!repliesByParent[pid]) repliesByParent[pid] = [];
                  repliesByParent[pid].push(c);
                }
              }

              if (topLevelComments.length === 0) {
                return <p className="text-xs text-[#55526B]">No comments posted yet.</p>;
              }

              return (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {topLevelComments.map((c) => {
                    const targetReq = requirements.find((r) => r.id === c.targetId);
                    const replies = repliesByParent[c.id] || [];
                    const topicLabel = targetReq
                      ? `Re: ${targetReq.title}`
                      : c.targetId.startsWith('reqform:')
                        ? `Requirement: ${c.targetId.split(':').slice(2).join(' ').replace(/_/g, ' ')}`
                        : c.targetId.startsWith('briefreq:')
                          ? `Analyzed requirement (${c.targetId.split(':')[1]})`
                          : c.targetId.startsWith('briefq:')
                            ? `Clarification question (${c.targetId.split(':')[1]})`
                            : c.targetId.startsWith('conflict:')
                              ? `Conflict discussion`
                              : 'General';
                    return (
                      <div key={c.id} className="space-y-1.5">
                        <div
                          className={`rounded-xl p-3 border text-xs space-y-1 ${
                            c.authorRole === 'client'
                              ? 'bg-[#DDF4E7]/35 border-[#B2E3C7]/70'
                              : 'bg-[#E9DFFF]/35 border-[#CFC0F8]/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#55526B]">
                            <span className="truncate capitalize">{topicLabel}</span>
                            <span className="capitalize shrink-0">{c.authorRole}</span>
                          </div>
                          <p className="text-[#1D1B2A] leading-relaxed whitespace-pre-wrap">{c.body}</p>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[10px] text-[#55526B]">
                              {c.authorName} &middot; {formatTimestamp(c.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setReplyOpenFor((prev) => (prev === c.id ? null : c.id))
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#4B2E8A] hover:underline cursor-pointer"
                            >
                              <Reply className="w-3 h-3" />
                              Reply
                            </button>
                          </div>
                        </div>

                        {replies.length > 0 && (
                          <div className="ml-4 pl-2.5 border-l-2 border-slate-200 space-y-1.5">
                            {replies.map((r) => (
                              <div
                                key={r.id}
                                className={`rounded-lg p-2.5 border text-xs space-y-0.5 ${
                                  r.authorRole === 'client'
                                    ? 'bg-[#DDF4E7]/25 border-[#B2E3C7]/60'
                                    : 'bg-[#E9DFFF]/25 border-[#CFC0F8]/60'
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
                                  void handleSendReply(c.id);
                                }
                              }}
                              placeholder={`Reply to ${c.authorName}...`}
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#5B3DF5]"
                            />
                            <button
                              type="button"
                              disabled={
                                sendingReplyFor === c.id || !(replyDrafts[c.id] || '').trim()
                              }
                              onClick={() => void handleSendReply(c.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#5B3DF5] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                            >
                              {sendingReplyFor === c.id ? '...' : 'Reply'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </section>
        </div>
      </div>
    </div>
  );
}
