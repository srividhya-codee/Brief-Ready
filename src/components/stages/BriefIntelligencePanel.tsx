import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  HelpCircle,
  Lightbulb,
  Loader2,
  Palette,
  Plus,
  Sparkles,
} from 'lucide-react';
import { WEBSITE_TYPES } from '../../config/websiteTypes';
import {
  addRequirement,
  runBriefIntelligence,
  saveDiscoveryChoice,
} from '../../lib/briefService';
import type {
  BriefIntelligenceResult,
  DesignDnaItemDoc,
  DiscoveryChoiceDoc,
  ProjectDoc,
  RequirementDoc,
  UserProfile,
} from '../../types';

interface BriefIntelligencePanelProps {
  project: ProjectDoc;
  profile: UserProfile;
  discoveryChoices: DiscoveryChoiceDoc[];
  designDnaItems: DesignDnaItemDoc[];
  requirements: RequirementDoc[];
  onApplyDraft: (draft: BriefIntelligenceResult['projectBriefDraft']) => void;
}

const PRIORITY_STYLES: Record<'High' | 'Medium' | 'Low', string> = {
  High: 'bg-[#FFE0D6] text-[#8F3520] border-[#F7B9A6]',
  Medium: 'bg-[#E9DFFF] text-[#4B2E8A] border-[#CFC0F8]',
  Low: 'bg-[#D9F0FF] text-[#124F7A] border-[#A7DCFF]',
};

export function BriefIntelligencePanel({
  project,
  profile,
  discoveryChoices,
  designDnaItems,
  requirements,
  onApplyDraft,
}: BriefIntelligencePanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BriefIntelligenceResult | null>(null);
  const [addedFeatures, setAddedFeatures] = useState<Record<string, boolean>>({});
  const [savedQuestions, setSavedQuestions] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const siteType = WEBSITE_TYPES[project.websiteType] || WEBSITE_TYPES.custom;
  const dnaConfig = designDnaItems.find((i) => i.kind === 'config');
  const dnaRefs = designDnaItems.filter((i) => i.kind === 'reference');

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const discoveryAnswers = discoveryChoices
        .filter((c) => c.targetKind === 'question' && c.note.trim())
        .map((c) => {
          const matchedQ = siteType.questions.find((q) => q.id === c.targetId);
          return {
            question: matchedQ ? matchedQ.prompt : c.targetId,
            answer: c.note,
          };
        });

      const referencesSummary = dnaRefs
        .map(
          (r) =>
            `${r.title}${r.isFavorite ? ' (favorite)' : ''}${r.likes ? ` — likes: ${r.likes}` : ''}${r.dislikes ? ` — dislikes: ${r.dislikes}` : ''}`
        )
        .join('; ');

      const res = await runBriefIntelligence({
        websiteType: siteType.label,
        projectTitle: project.title,
        description: project.description || '',
        businessSummary: project.businessSummary || '',
        targetAudience: project.targetAudience || '',
        primaryGoal: project.primaryGoal || '',
        discoveryAnswers,
        designPreferences: {
          paletteColors: dnaConfig?.paletteColors || [],
          typographyStyle: dnaConfig?.typographyStyle || '',
          savedLayout: dnaConfig?.savedLayout || '',
          referencesSummary,
        },
        existingRequirements: requirements.map((r) => `${r.title} (${r.status})`),
      });

      setResult(res);
      setAddedFeatures({});
      setSavedQuestions({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze your project brief right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerFollowUp = async (questionText: string, answer: string, key: string) => {
    setSavingKey(key);
    setError(null);
    try {
      const slug = `ai_${questionText
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 60)}`;
      await saveDiscoveryChoice({
        projectId: project.id,
        websiteType: project.websiteType,
        targetKind: 'question',
        targetId: slug,
        choice: 'answered',
        note: answer,
        actor: profile,
      });
      setSavedQuestions((prev) => ({ ...prev, [key]: answer }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your answer.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleApproveSuggestion = async (
    feat: BriefIntelligenceResult['suggestedFeatures'][number]
  ) => {
    setSavingKey(feat.title);
    setError(null);
    try {
      await addRequirement({
        projectId: project.id,
        title: feat.title,
        detail: feat.detail,
        reason: feat.reason,
        source: 'ai_suggested',
        status: 'pending',
        scopeVersion: project.scopeVersion || 1,
        actor: profile,
      });
      setAddedFeatures((prev) => ({ ...prev, [feat.title]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add this suggestion to requirements.');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A]">
              Stage 5 · Brief Intelligence
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1D1B2A]">
              Smart Brief Review for {siteType.label}
            </h2>
            <p className="text-xs sm:text-sm text-[#55526B] max-w-2xl leading-relaxed">
              Spot missing details, conflicting choices, tailored follow-up questions, and feature suggestions based on everything saved so far. Nothing is added to your project unless you approve it.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyze}
            className="btn-gradient-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing brief...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {result ? 'Re-run Brief Intelligence' : 'Analyze my brief'}
              </>
            )}
          </button>
        </div>

        {/* Context snapshot chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-2">
          <div className="rounded-xl bg-[#FFE0D6]/50 border border-[#F7B9A6]/70 px-3 py-2">
            <div className="text-[#8F3520] font-medium">Website type</div>
            <div className="font-bold text-[#1D1B2A] truncate">{siteType.label}</div>
          </div>
          <div className="rounded-xl bg-[#D9F0FF]/55 border border-[#A7DCFF]/70 px-3 py-2">
            <div className="text-[#124F7A] font-medium">Q&amp;A answered</div>
            <div className="font-bold text-[#1D1B2A] tabular-nums">
              {discoveryChoices.filter((c) => c.targetKind === 'question').length}
            </div>
          </div>
          <div className="rounded-xl bg-[#E9DFFF]/60 border border-[#CFC0F8]/70 px-3 py-2">
            <div className="text-[#4B2E8A] font-medium">Design refs</div>
            <div className="font-bold text-[#1D1B2A] tabular-nums">{dnaRefs.length}</div>
          </div>
          <div className="rounded-xl bg-[#DDF4E7]/60 border border-[#B2E3C7]/70 px-3 py-2">
            <div className="text-[#165A38] font-medium">Requirements</div>
            <div className="font-bold text-[#1D1B2A] tabular-nums">{requirements.length}</div>
          </div>
        </div>

        {error && (
          <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
            {error}
          </div>
        )}
      </section>

      {!result && !loading && (
        <section className="rounded-2xl border border-dashed border-[#CFC0F8] bg-[#E9DFFF]/25 p-8 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-[#1D1B2A]">
            Ready when you are
          </h3>
          <p className="text-sm text-[#55526B] max-w-md mx-auto">
            Click &ldquo;Analyze my brief&rdquo; to review your {siteType.label.toLowerCase()} answers, Design DNA board, and requirements for gaps or smart recommendations.
          </p>
        </section>
      )}

      {loading && (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card-saas border border-slate-100 rounded-2xl p-5 animate-pulse space-y-3">
              <div className="h-4 w-1/3 bg-[#E9DFFF] rounded" />
              <div className="h-3 w-full bg-slate-100 rounded" />
              <div className="h-3 w-5/6 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {result && !loading && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Missing Requirements */}
            <section className="card-saas border border-[#F7B9A6]/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#FFE0D6] text-[#8F3520] flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Missing Requirements
                </h3>
              </div>
              {result.missingRequirements.length === 0 ? (
                <p className="text-xs text-[#55526B]">No major gaps spotted.</p>
              ) : (
                <div className="space-y-2.5">
                  {result.missingRequirements.map((item, idx) => (
                    <div
                      key={`${item.title}-${idx}`}
                      className="rounded-xl bg-[#FFF9F2] border border-[#F7B9A6]/60 p-3.5 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#1D1B2A]">{item.title}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${PRIORITY_STYLES[item.priority]}`}
                        >
                          {item.priority}
                        </span>
                      </div>
                      <p className="text-xs text-[#55526B] leading-relaxed">{item.whyItMatters}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Conflicts */}
            <section className="card-saas border border-rose-200/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Conflicts &amp; Watch-Outs
                </h3>
              </div>
              {result.conflicts.length === 0 ? (
                <p className="text-xs text-[#55526B]">
                  No conflicting selections detected in your brief so far.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {result.conflicts.map((c, idx) => (
                    <div
                      key={`${c.issue}-${idx}`}
                      className="rounded-xl bg-rose-50/50 border border-rose-200/70 p-3.5 space-y-1"
                    >
                      <div className="font-semibold text-sm text-[#1D1B2A]">{c.issue}</div>
                      <p className="text-xs text-[#55526B] leading-relaxed">
                        <span className="font-semibold text-rose-800">Tip:</span> {c.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Domain Follow-Up Questions */}
          {result.followUpQuestions.length > 0 && (
            <section className="card-saas border border-[#A7DCFF]/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#D9F0FF] text-[#124F7A] flex items-center justify-center">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                    Follow-Up Questions
                  </h3>
                  <p className="text-xs text-[#55526B]">
                    Click an option to save your answer straight to Business Discovery.
                  </p>
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                {result.followUpQuestions.map((q, idx) => {
                  const qKey = `q-${idx}`;
                  const chosen = savedQuestions[qKey];
                  return (
                    <div
                      key={qKey}
                      className="rounded-xl bg-[#D9F0FF]/25 border border-[#A7DCFF]/70 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#1D1B2A] leading-snug">
                          {q.question}
                        </p>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${PRIORITY_STYLES[q.priority]}`}
                        >
                          {q.priority}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {q.options.map((opt) => {
                          const isSaved = chosen === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={savingKey === qKey}
                              onClick={() => handleAnswerFollowUp(q.question, opt, qKey)}
                              className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                                isSaved
                                  ? 'bg-[#16794B] text-white border-[#16794B]'
                                  : 'bg-white text-[#1D1B2A] border-slate-200 hover:border-[#1468A3] hover:bg-[#D9F0FF]/40'
                              }`}
                            >
                              {isSaved && <Check className="w-3 h-3" />}
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Suggested Features (must be approved explicitly) */}
          <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center">
                <Lightbulb className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Suggested Features
                </h3>
                <p className="text-xs text-[#55526B]">
                  Approve any idea to send it to your shared Requirements checklist for both roles to review.
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              {result.suggestedFeatures.map((feat, idx) => {
                const isAdded = Boolean(addedFeatures[feat.title]);
                return (
                  <div
                    key={`${feat.title}-${idx}`}
                    className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-sm text-[#1D1B2A]">{feat.title}</div>
                      <p className="text-xs text-[#55526B] leading-relaxed">{feat.detail}</p>
                      <p className="text-[11px] text-[#4B2E8A] bg-[#E9DFFF]/45 rounded-lg px-2.5 py-1.5 mt-1.5">
                        <span className="font-semibold">Why:</span> {feat.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isAdded || savingKey === feat.title}
                      onClick={() => handleApproveSuggestion(feat)}
                      className={`self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                        isAdded
                          ? 'bg-[#DDF4E7] text-[#165A38]'
                          : 'bg-[#5B3DF5] text-white hover:bg-[#4A2EDB] disabled:opacity-50'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Added as pending requirement
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          {savingKey === feat.title ? 'Adding...' : 'Add to requirements'}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Design Recommendations */}
          {result.designRecommendations.length > 0 && (
            <section className="card-saas border border-[#B2E3C7]/80 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center">
                  <Palette className="w-4 h-4" />
                </div>
                <h3 className="font-display font-bold text-lg text-[#1D1B2A]">
                  Design Recommendations
                </h3>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {result.designRecommendations.map((rec, idx) => (
                  <div
                    key={`${rec.topic}-${idx}`}
                    className="rounded-xl bg-[#DDF4E7]/30 border border-[#B2E3C7]/70 p-3.5 space-y-1"
                  >
                    <div className="text-xs font-bold text-[#165A38] uppercase tracking-wider">
                      {rec.topic}
                    </div>
                    <p className="text-xs text-[#1D1B2A] leading-relaxed">{rec.recommendation}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Project Brief Draft */}
          <section className="card-saas border border-[#B2E3C7] rounded-2xl p-5 sm:p-6 space-y-4 bg-gradient-to-br from-[#FFFFFF] via-[#FFF9F2] to-[#DDF4E7]/35">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#165A38]">
                  Structured Brief Draft
                </p>
                <h3 className="font-display font-bold text-xl text-[#1D1B2A]">
                  Ready to review in Scope Lock
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onApplyDraft(result.projectBriefDraft)}
                className="btn-gradient-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Copy draft to Scope Agreement
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['Objectives', result.projectBriefDraft.objectives],
                  ['Website Pages', result.projectBriefDraft.pages],
                  ['Features', result.projectBriefDraft.features],
                  ['Design Preferences', result.projectBriefDraft.designPreferences],
                  ['Integrations', result.projectBriefDraft.integrations],
                  ['Deliverables', result.projectBriefDraft.deliverables],
                  ['Excluded Features', result.projectBriefDraft.excludedFeatures],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1"
                >
                  <div className="font-bold text-[#1D1B2A]">{label}</div>
                  <p className="text-[#55526B] whitespace-pre-wrap leading-relaxed">
                    {val || '—'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
