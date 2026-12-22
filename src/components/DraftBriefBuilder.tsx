import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Palette,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Type,
  X,
} from 'lucide-react';
import {
  DESIGN_PALETTE_PRESETS,
  TYPOGRAPHY_STYLES,
  WEBSITE_TYPES,
  WEBSITE_TYPE_LIST,
  type WebsiteTypeId,
} from '../config/websiteTypes';
import {
  BRIEF_FEATURE_OPTIONS,
  BRIEF_LAYOUT_OPTIONS,
  BRIEF_STYLES_BY_DOMAIN,
  getDomainThumbnail,
  type BriefStyleCard,
} from '../config/briefCatalog';
import {
  buildStructuredBriefFields,
  type DraftBriefData,
} from '../lib/draftBriefStorage';
import { runBriefIntelligence } from '../lib/briefService';
import type { BriefIntelligenceResult } from '../types';

interface DraftBriefBuilderProps {
  initialDraft: DraftBriefData;
  isAuthenticated: boolean;
  signingIn: boolean;
  savingToCloud: boolean;
  authError: string | null;
  onDraftChange: (next: DraftBriefData) => void;
  onBack: () => void;
  onSignInAndSave: (draft: DraftBriefData) => void;
  onSignInForAi: (draft: DraftBriefData) => void;
  onSaveAuthenticated: (draft: DraftBriefData) => Promise<void>;
}

const STEPS = [
  { num: 1, short: 'Domain', title: 'Business Domain', icon: Compass, bg: 'bg-[#FFE0D6]', text: 'text-[#8F3520]', border: 'border-[#F7B9A6]' },
  { num: 2, short: 'Style', title: 'Visual Style', icon: Palette, bg: 'bg-[#E9DFFF]', text: 'text-[#4B2E8A]', border: 'border-[#CFC0F8]' },
  { num: 3, short: 'AI Ideas', title: 'AI Discovery', icon: Sparkles, bg: 'bg-[#D9F0FF]', text: 'text-[#124F7A]', border: 'border-[#A7DCFF]' },
  { num: 4, short: 'Brief', title: 'Structured Brief', icon: FileText, bg: 'bg-[#DDF4E7]', text: 'text-[#165A38]', border: 'border-[#B2E3C7]' },
  { num: 5, short: 'Save', title: 'Save & Invite', icon: Lock, bg: 'bg-[#DDF4E7]', text: 'text-[#165A38]', border: 'border-[#B2E3C7]' },
] as const;

function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={`${className} shrink-0 bg-white rounded-full p-0.5 shadow-sm`}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function FeatureGlyph({ id }: { id: string }) {
  const cls = 'w-5 h-5';
  switch (id) {
    case 'online-ordering':
      return <ShoppingBag className={cls} />;
    case 'online-payments':
      return <CreditCard className={cls} />;
    case 'appointment-booking':
      return <Calendar className={cls} />;
    case 'photo-gallery':
      return <ImageIcon className={cls} />;
    case 'customer-reviews':
      return <Star className={cls} />;
    case 'contact-form':
      return <MessageSquare className={cls} />;
    case 'whatsapp-chat':
      return <MessageCircle className={cls} />;
    case 'map-hours':
      return <MapPin className={cls} />;
    case 'offers-coupons':
      return <Tag className={cls} />;
    case 'faq-section':
      return <HelpCircle className={cls} />;
    default:
      return <Layers className={cls} />;
  }
}

function LayoutWireframe({ id, active }: { id: string; active: boolean }) {
  const accent = active ? 'bg-[#5B3DF5]' : 'bg-[#CFC0F8]';
  const soft = active ? 'bg-[#E9DFFF]' : 'bg-slate-200/80';
  const line = 'h-1.5 rounded-full bg-slate-200';

  if (id === 'Split hero layout') {
    return (
      <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-2.5 flex items-center gap-2">
        <div className="flex-1 space-y-1.5">
          <div className={`h-2 w-4/5 rounded-full ${accent}`} />
          <div className={`${line} w-full`} />
          <div className={`${line} w-2/3`} />
          <div className="h-3 w-10 rounded-md bg-[#16794B]/80 mt-1" />
        </div>
        <div className={`w-1/2 h-full rounded-lg ${soft}`} />
      </div>
    );
  }
  if (id === 'Centered hero layout') {
    return (
      <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-2.5 flex flex-col items-center justify-center gap-1.5">
        <div className={`h-2 w-3/5 rounded-full ${accent}`} />
        <div className={`${line} w-4/5`} />
        <div className="h-3 w-12 rounded-md bg-[#16794B]/80" />
        <div className={`w-4/5 h-5 rounded-lg ${soft} mt-0.5`} />
      </div>
    );
  }
  if (id === 'Product grid layout') {
    return (
      <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-2.5 flex flex-col gap-1.5">
        <div className={`h-2 w-1/3 rounded-full ${accent}`} />
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          <div className={`rounded-md ${soft}`} />
          <div className={`rounded-md ${soft}`} />
          <div className={`rounded-md ${soft}`} />
        </div>
      </div>
    );
  }
  if (id === 'Full-width image layout') {
    return (
      <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-1.5 flex flex-col gap-1.5">
        <div className={`flex-1 rounded-lg ${soft} relative flex items-end p-2`}>
          <div className={`h-2.5 w-2/5 rounded-full ${accent}`} />
        </div>
        <div className="flex gap-1.5 px-1">
          <div className={`${line} flex-1`} />
          <div className={`${line} flex-1`} />
        </div>
      </div>
    );
  }
  if (id === 'Minimal editorial layout') {
    return (
      <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-3 flex flex-col justify-center gap-1.5">
        <div className={`h-2.5 w-1/2 rounded-full ${accent}`} />
        <div className={`${line} w-full`} />
        <div className={`${line} w-5/6`} />
        <div className={`${line} w-3/5`} />
      </div>
    );
  }
  return (
    <div className="h-20 rounded-xl bg-[#FFF9F2] border border-slate-200/70 p-2 flex gap-2">
      <div className={`w-8 h-full rounded-lg ${soft} p-1 flex flex-col gap-1`}>
        <div className={`h-1.5 rounded-full ${accent}`} />
        <div className="h-1 rounded-full bg-white/80" />
        <div className="h-1 rounded-full bg-white/80" />
      </div>
      <div className="flex-1 flex flex-col gap-1.5 py-0.5">
        <div className={`h-2 w-2/5 rounded-full ${accent}`} />
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          <div className="rounded-md bg-white border border-slate-200/80" />
          <div className="rounded-md bg-white border border-slate-200/80" />
        </div>
      </div>
    </div>
  );
}

export function DraftBriefBuilder({
  initialDraft,
  isAuthenticated,
  signingIn,
  savingToCloud,
  authError,
  onDraftChange,
  onBack,
  onSignInAndSave,
  onSignInForAi,
  onSaveAuthenticated,
}: DraftBriefBuilderProps) {
  const [draft, setDraft] = useState<DraftBriefData>(initialDraft);
  const [zoomStyle, setZoomStyle] = useState<BriefStyleCard | null>(null);
  const [customColor, setCustomColor] = useState(initialDraft.paletteColors[0] || '#5B3DF5');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [customQuestionInputs, setCustomQuestionInputs] = useState<Record<string, string>>({});

  const updateDraft = (patch: Partial<DraftBriefData>) => {
    setDraft((prev) => {
      const next: DraftBriefData = { ...prev, ...patch, updatedAt: Date.now() };
      onDraftChange(next);
      return next;
    });
  };

  const step = Math.min(5, Math.max(1, draft.currentStep || 1));
  const setStep = (num: number) => {
    const clamped = Math.min(5, Math.max(1, num));
    updateDraft({ currentStep: clamped });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeConfig = WEBSITE_TYPES[draft.websiteType] || WEBSITE_TYPES.custom;
  const domainStyles = BRIEF_STYLES_BY_DOMAIN[draft.websiteType] || BRIEF_STYLES_BY_DOMAIN.custom;
  const selectedStyleCard =
    domainStyles.find((s) => s.id === draft.selectedStyleId) || domainStyles[0];

  const structuredBrief = useMemo(() => buildStructuredBriefFields(draft), [draft]);

  const handleSelectDomain = (typeId: WebsiteTypeId) => {
    const firstStyle = BRIEF_STYLES_BY_DOMAIN[typeId]?.[0] || BRIEF_STYLES_BY_DOMAIN.custom[0];
    const recommended = BRIEF_FEATURE_OPTIONS.filter((f) => f.recommendedFor.includes(typeId))
      .slice(0, 3)
      .map((f) => f.id);
    updateDraft({
      websiteType: typeId,
      selectedStyleId: firstStyle.id,
      selectedStyleLabel: firstStyle.label,
      selectedStylePresetRef: firstStyle.presetRef,
      selectedFeatureIds: recommended.length > 0 ? recommended : draft.selectedFeatureIds,
    });
  };

  const handleToggleFeature = (featId: string) => {
    const exists = draft.selectedFeatureIds.includes(featId);
    const next = exists
      ? draft.selectedFeatureIds.filter((id) => id !== featId)
      : [...draft.selectedFeatureIds, featId];
    updateDraft({ selectedFeatureIds: next });
  };

  const handleSelectAnswer = (qId: string, answer: string) => {
    updateDraft({
      discoveryAnswers: {
        ...draft.discoveryAnswers,
        [qId]: answer,
      },
    });
  };

  const handleAddCustomColor = () => {
    const hex = customColor.trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    if (draft.paletteColors.includes(hex)) return;
    const next = [...draft.paletteColors.slice(0, 5), hex];
    updateDraft({ paletteColors: next });
  };

  const handleRemoveColor = (index: number) => {
    if (draft.paletteColors.length <= 2) return;
    updateDraft({
      paletteColors: draft.paletteColors.filter((_, i) => i !== index),
    });
  };

  const handleToggleAiFeature = (feat: BriefIntelligenceResult['suggestedFeatures'][number]) => {
    const exists = draft.approvedAiFeatures.some((f) => f.title === feat.title);
    const next = exists
      ? draft.approvedAiFeatures.filter((f) => f.title !== feat.title)
      : [...draft.approvedAiFeatures, feat];
    updateDraft({ approvedAiFeatures: next });
  };

  const handleRunAi = async () => {
    if (!isAuthenticated) {
      onSignInForAi(draft);
      return;
    }
    setAiBusy(true);
    setAiError(null);
    try {
      const discoveryList = Object.entries(draft.discoveryAnswers)
        .filter(([, ans]) => ans.trim())
        .map(([qId, answer]) => {
          const found = activeConfig.questions.find((q) => q.id === qId);
          return { question: found ? found.prompt : qId, answer };
        });

      const pickedLabels = draft.selectedFeatureIds
        .map((id) => BRIEF_FEATURE_OPTIONS.find((f) => f.id === id)?.label)
        .filter((label): label is string => Boolean(label));

      const result = await runBriefIntelligence({
        websiteType: activeConfig.label,
        projectTitle: draft.title.trim() || `${activeConfig.label} Website`,
        description: draft.description.trim(),
        businessSummary: draft.businessSummary.trim(),
        targetAudience: draft.targetAudience.trim(),
        primaryGoal: draft.primaryGoal.trim(),
        discoveryAnswers: discoveryList,
        designPreferences: {
          paletteColors: draft.paletteColors,
          typographyStyle:
            TYPOGRAPHY_STYLES.find((t) => t.id === draft.typographyStyle)?.label ||
            draft.typographyStyle,
          savedLayout: draft.selectedLayout,
          referencesSummary: `${draft.selectedStyleLabel} (${activeConfig.label} reference style)`,
        },
        existingRequirements: [
          ...pickedLabels,
          ...draft.approvedAiFeatures.map((f) => f.title),
        ],
      });

      updateDraft({ aiResult: result });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run AI analysis right now.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleFinalSave = async () => {
    setSaveError(null);
    if (!isAuthenticated) {
      onSignInAndSave(draft);
      return;
    }
    try {
      await onSaveAuthenticated(draft);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save your brief. Please retry.');
    }
  };

  const sampleHeading =
    draft.title.trim() ||
    (draft.websiteType === 'bakery'
      ? 'Sweet Morning Bakery'
      : draft.websiteType === 'tailoring'
        ? 'Meera Tailoring Studio'
        : draft.websiteType === 'restaurant'
          ? 'Spice Garden Kitchen'
          : draft.websiteType === 'ecommerce'
            ? 'Bloom Everyday Shop'
            : draft.websiteType === 'portfolio'
              ? 'Ananya Photo Studio'
              : draft.websiteType === 'educational'
                ? 'BrightPath Academy'
                : 'Your Website Title');

  const answeredCount = Object.values(draft.discoveryAnswers).filter((v) => v.trim()).length;

  return (
    <div className="min-h-screen bg-pastel-mesh flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-violet-100/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-[#55526B] hover:text-[#1D1B2A] hover:bg-[#FFF9F2] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
              <div className="h-5 w-px bg-slate-200 hidden sm:block" />
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
                  B
                </div>
                <span className="font-display font-bold text-base sm:text-lg text-[#1D1B2A] truncate">
                  Visual Brief Builder
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                  isAuthenticated
                    ? 'bg-[#DDF4E7] text-[#165A38] border-[#B2E3C7]'
                    : 'bg-[#FFF9F2] text-[#55526B] border-slate-200'
                }`}
              >
                {isAuthenticated ? 'Signed in · Draft ready' : 'Draft saved locally'}
              </span>
            </div>
          </div>

          {/* Step Strip */}
          <nav className="flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Brief steps">
            {STEPS.map((st) => {
              const isActive = step === st.num;
              const isDone = step > st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => setStep(st.num)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
                    isActive
                      ? `${st.bg} ${st.text} ${st.border} shadow-xs`
                      : isDone
                        ? 'bg-white text-[#165A38] border-[#B2E3C7]'
                        : 'bg-white/80 text-[#55526B] border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center ${
                      isActive
                        ? 'bg-white text-[#1D1B2A]'
                        : isDone
                          ? 'bg-[#DDF4E7] text-[#165A38]'
                          : 'bg-[#FFF9F2] text-[#55526B]'
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : st.num}
                  </span>
                  <span>{st.short}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {(authError || saveError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-sm text-rose-800 shadow-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{saveError || authError}</span>
          </div>
        )}

        {/* STEP 1: BUSINESS DOMAIN */}
        {step === 1 && (
          <div className="space-y-6">
            <section className="card-saas border border-[#F7B9A6]/80 rounded-2xl p-6 sm:p-7">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8F3520] bg-[#FFE0D6] px-3 py-1 rounded-full mb-2.5">
                <Compass className="w-3.5 h-3.5" />
                Step 1 · No invite code needed
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A]">
                What kind of website are you planning?
              </h1>
              <p className="text-sm text-[#55526B] mt-1">
                Pick the closest business type and add a quick name. You can change anything later.
              </p>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {WEBSITE_TYPE_LIST.map((type) => {
                  const selected = draft.websiteType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => handleSelectDomain(type.id)}
                      className={`group rounded-2xl overflow-hidden text-left border-2 transition-all cursor-pointer bg-white flex flex-col ${
                        selected
                          ? 'border-[#5B3DF5] ring-4 ring-[#E9DFFF] shadow-sm'
                          : 'border-slate-200/80 hover:border-[#CFC0F8]'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        <img
                          src={getDomainThumbnail(type.id)}
                          alt={`${type.label} preview`}
                          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        {selected && (
                          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#5B3DF5] text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="font-display text-sm font-bold text-[#1D1B2A] leading-tight">
                          {type.label}
                        </div>
                        <div className="text-[11px] text-[#55526B] mt-0.5 line-clamp-2">
                          {type.tagline}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="card-saas border border-[#CFC0F8]/70 rounded-2xl p-6 sm:p-7 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#1D1B2A]">
                Tell us a little about your project
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="draft-title"
                    className="block text-xs font-semibold text-[#55526B] mb-1.5"
                  >
                    Project or business name
                  </label>
                  <input
                    id="draft-title"
                    type="text"
                    maxLength={120}
                    placeholder={`e.g. ${sampleHeading}`}
                    value={draft.title}
                    onChange={(e) => updateDraft({ title: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="draft-audience"
                    className="block text-xs font-semibold text-[#55526B] mb-1.5"
                  >
                    Who will visit this website?
                  </label>
                  <input
                    id="draft-audience"
                    type="text"
                    maxLength={300}
                    placeholder="e.g. Local families, brides, busy professionals"
                    value={draft.targetAudience}
                    onChange={(e) => updateDraft({ targetAudience: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="draft-goal"
                  className="block text-xs font-semibold text-[#55526B] mb-1.5"
                >
                  Main goal (what should visitors do?)
                </label>
                <input
                  id="draft-goal"
                  type="text"
                  maxLength={300}
                  placeholder="e.g. Order cakes online, book a fitting appointment, request a quote"
                  value={draft.primaryGoal}
                  onChange={(e) => updateDraft({ primaryGoal: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-summary"
                  className="block text-xs font-semibold text-[#55526B] mb-1.5"
                >
                  Short description (optional)
                </label>
                <textarea
                  id="draft-summary"
                  rows={3}
                  maxLength={1000}
                  placeholder="Share what your business offers and anything special you want visitors to know."
                  value={draft.businessSummary}
                  onChange={(e) =>
                    updateDraft({ businessSummary: e.target.value, description: e.target.value })
                  }
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF9F2] border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5] resize-none"
                />
              </div>
            </section>
          </div>
        )}

        {/* STEP 2: VISUAL STYLE (PICTORIAL CUSTOMIZATION) */}
        {step === 2 && (
          <div className="space-y-6">
            {/* Website style previews */}
            <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B2E8A] bg-[#E9DFFF] px-3 py-1 rounded-full mb-2">
                    <Palette className="w-3.5 h-3.5" />
                    Website style inspiration
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#1D1B2A]">
                    Pick a starting look for {activeConfig.label}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#55526B] mt-0.5">
                    Choose by looking at sample previews — tap the expand icon to zoom in.
                  </p>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#55526B] bg-[#FFF9F2] border border-slate-200 px-2.5 py-1 rounded-full self-start sm:self-auto">
                  Reference only
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {domainStyles.map((style) => {
                  const selected = draft.selectedStyleId === style.id;
                  return (
                    <div
                      key={style.id}
                      className={`group rounded-2xl overflow-hidden border-2 bg-white transition-all flex flex-col ${
                        selected
                          ? 'border-[#5B3DF5] ring-4 ring-[#E9DFFF] shadow-sm'
                          : 'border-slate-200/80 hover:border-[#CFC0F8]'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                        <img
                          src={style.image}
                          alt={style.label}
                          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        {selected && (
                          <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[#5B3DF5] text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setZoomStyle(style)}
                          aria-label={`Zoom ${style.label}`}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-[#1D1B2A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="font-display text-sm font-bold text-[#1D1B2A]">
                            {style.label}
                          </div>
                          <div className="text-[11px] font-medium text-[#4B2E8A] mt-0.5">
                            {style.mood}
                          </div>
                          <p className="text-[11px] text-[#55526B] mt-1 leading-relaxed">
                            {style.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft({
                              selectedStyleId: style.id,
                              selectedStyleLabel: style.label,
                              selectedStylePresetRef: style.presetRef,
                            })
                          }
                          className={`w-full py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#5B3DF5] text-white'
                              : 'bg-[#E9DFFF]/70 text-[#4B2E8A] hover:bg-[#E9DFFF]'
                          }`}
                        >
                          {selected ? 'Selected' : 'Select style'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Homepage Layout Picker */}
            <section className="card-saas border border-[#A7DCFF]/80 rounded-2xl p-6 sm:p-7">
              <div className="flex items-center gap-2 mb-4">
                <Layers className="w-5 h-5 text-[#124F7A]" />
                <h3 className="font-display text-xl font-bold text-[#1D1B2A]">
                  Homepage layout
                </h3>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {BRIEF_LAYOUT_OPTIONS.map((layout) => {
                  const active = draft.selectedLayout === layout.id;
                  return (
                    <button
                      key={layout.id}
                      type="button"
                      onClick={() => updateDraft({ selectedLayout: layout.id })}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer bg-white ${
                        active
                          ? 'border-[#5B3DF5] ring-4 ring-[#E9DFFF]'
                          : 'border-slate-200/80 hover:border-[#A7DCFF]'
                      }`}
                    >
                      <LayoutWireframe id={layout.id} active={active} />
                      <div className="flex items-center justify-between gap-2 mt-3">
                        <span className="font-display text-sm font-bold text-[#1D1B2A]">
                          {layout.label}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-[#5B3DF5] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#55526B] mt-0.5">{layout.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Colour Palette & Typography */}
            <div className="grid lg:grid-cols-2 gap-6">
              <section className="card-saas border border-[#F7B9A6]/80 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Palette className="w-5 h-5 text-[#8F3520]" />
                  <h3 className="font-display text-xl font-bold text-[#1D1B2A]">Colour palette</h3>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  {DESIGN_PALETTE_PRESETS.map((preset) => {
                    const isSame =
                      preset.colors.length === draft.paletteColors.length &&
                      preset.colors.every((c, idx) => c === draft.paletteColors[idx]);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateDraft({ paletteColors: [...preset.colors] })}
                        className={`p-3 rounded-xl border-2 text-left bg-white transition-all cursor-pointer ${
                          isSame
                            ? 'border-[#5B3DF5] ring-2 ring-[#E9DFFF]'
                            : 'border-slate-200/80 hover:border-[#F7B9A6]'
                        }`}
                      >
                        <div className="flex gap-1.5 mb-2">
                          {preset.colors.map((hex) => (
                            <span
                              key={hex}
                              className="w-6 h-6 rounded-lg border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <div className="text-xs font-semibold text-[#1D1B2A]">{preset.name}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="text-xs font-semibold text-[#55526B]">Your selected colours</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {draft.paletteColors.map((hex, idx) => (
                      <div
                        key={`${hex}-${idx}`}
                        className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg bg-[#FFF9F2] border border-slate-200"
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[11px] font-mono text-[#1D1B2A]">{hex}</span>
                        {draft.paletteColors.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveColor(idx)}
                            aria-label={`Remove colour ${hex}`}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer bg-white"
                      aria-label="Pick custom colour"
                    />
                    <input
                      type="text"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-28 px-3 py-1.5 text-xs font-mono bg-[#FFF9F2] border border-slate-200 rounded-lg"
                      placeholder="#5B3DF5"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomColor}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E9DFFF] text-[#4B2E8A] text-xs font-semibold hover:bg-[#DDD0FD] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </section>

              <section className="card-saas border border-[#CFC0F8]/80 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Type className="w-5 h-5 text-[#4B2E8A]" />
                  <h3 className="font-display text-xl font-bold text-[#1D1B2A]">
                    Typography style
                  </h3>
                </div>
                <div className="space-y-3">
                  {TYPOGRAPHY_STYLES.map((font) => {
                    const active = draft.typographyStyle === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => updateDraft({ typographyStyle: font.id })}
                        className={`w-full p-4 rounded-xl border-2 text-left bg-white transition-all cursor-pointer ${
                          active
                            ? 'border-[#5B3DF5] ring-2 ring-[#E9DFFF]'
                            : 'border-slate-200/80 hover:border-[#CFC0F8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4B2E8A]">
                            {font.label}
                          </span>
                          {active && (
                            <span className="w-5 h-5 rounded-full bg-[#5B3DF5] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className={`text-xl text-[#1D1B2A] leading-snug ${font.fontClass}`}>
                          {sampleHeading}
                        </div>
                        <p className="text-xs text-[#55526B] mt-1">{font.preview}</p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Illustrated Website Features */}
            <section className="card-saas border border-[#B2E3C7]/90 rounded-2xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#1D1B2A]">
                    Website features you want
                  </h3>
                  <p className="text-xs sm:text-sm text-[#55526B] mt-0.5">
                    Tap any card to include or remove it from your brief.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#165A38] bg-[#DDF4E7] px-3 py-1 rounded-full self-start sm:self-auto">
                  {draft.selectedFeatureIds.length} selected
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {BRIEF_FEATURE_OPTIONS.map((feat) => {
                  const active = draft.selectedFeatureIds.includes(feat.id);
                  const recommended = feat.recommendedFor.includes(draft.websiteType);
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      onClick={() => handleToggleFeature(feat.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer bg-white flex items-start gap-3.5 ${
                        active
                          ? 'border-[#16794B] ring-2 ring-[#DDF4E7]'
                          : 'border-slate-200/80 hover:border-[#B2E3C7]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl ${feat.accentBg} ${feat.accentText} flex items-center justify-center shrink-0`}
                      >
                        <FeatureGlyph id={feat.id} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#1D1B2A] leading-tight">
                            {feat.label}
                          </span>
                          {active && (
                            <span className="w-5 h-5 rounded-full bg-[#16794B] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#55526B] mt-1 leading-relaxed">
                          {feat.desc}
                        </p>
                        {recommended && (
                          <span className="inline-block mt-2 text-[10px] font-semibold text-[#4B2E8A] bg-[#E9DFFF] px-2 py-0.5 rounded-full">
                            Popular for {activeConfig.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* STEP 3: AI DISCOVERY */}
        {step === 3 && (
          <div className="space-y-6">
            <section className="card-saas border border-[#A7DCFF]/80 rounded-2xl p-6 sm:p-7 space-y-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#124F7A] bg-[#D9F0FF] px-3 py-1 rounded-full mb-2">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Quick {activeConfig.label} Questions
                </span>
                <h2 className="font-display text-2xl font-bold text-[#1D1B2A]">
                  Answer a few simple choices
                </h2>
                <p className="text-sm text-[#55526B] mt-1">
                  Your answers help catch missing details before a freelancer starts quoting.
                </p>
              </div>

              <div className="space-y-4">
                {activeConfig.questions.map((q) => {
                  const current = draft.discoveryAnswers[q.id] || '';
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-[#FFF9F2] border border-slate-200/80 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-base font-bold text-[#1D1B2A]">
                          {q.prompt}
                        </p>
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#55526B] shrink-0">
                          {q.priority}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {q.options.map((opt) => {
                          const picked = current === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSelectAnswer(q.id, opt)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                                picked
                                  ? 'bg-[#5B3DF5] text-white border-[#5B3DF5] shadow-xs'
                                  : 'bg-white text-[#1D1B2A] border-slate-200 hover:border-[#CFC0F8]'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customQuestionInputs[q.id] ?? (q.options.includes(current) ? '' : current)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomQuestionInputs((prev) => ({ ...prev, [q.id]: val }));
                            handleSelectAnswer(q.id, val);
                          }}
                          placeholder="Or write your own answer..."
                          className="flex-1 px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-[#1D1B2A] focus:outline-none focus:border-[#5B3DF5]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* AI Brief Intelligence Card */}
            <section className="card-saas border border-[#CFC0F8]/90 rounded-2xl p-6 sm:p-7 space-y-5 bg-gradient-to-br from-white via-white to-[#E9DFFF]/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B2E8A] bg-[#E9DFFF] px-3 py-1 rounded-full mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI-Assisted Discovery
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1D1B2A]">
                    Check for missing requirements &amp; smart ideas
                  </h3>
                  <p className="text-xs sm:text-sm text-[#55526B] mt-1">
                    AI suggestions are never added automatically — you decide what joins your brief.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={aiBusy || signingIn}
                  onClick={handleRunAi}
                  className="btn-gradient-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {aiBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : isAuthenticated ? (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {draft.aiResult ? 'Re-run AI analysis' : 'Run AI Brief Intelligence'}
                    </>
                  ) : (
                    <>
                      <GoogleIcon className="w-4 h-4" />
                      Sign in with Google for AI analysis
                    </>
                  )}
                </button>
              </div>

              {!isAuthenticated && (
                <div className="rounded-xl bg-[#FFF9F2] border border-[#CFC0F8]/70 px-4 py-3 text-xs text-[#55526B] flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#5B3DF5] shrink-0 mt-0.5" />
                  <span>
                    To keep AI analysis secure, sign in with Google when you&apos;re ready. Your entire
                    draft stays safely saved on this device, and you can also skip AI and continue
                    to review your structured brief right now.
                  </span>
                </div>
              )}

              {aiError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {draft.aiResult && (
                <div className="space-y-5 pt-2">
                  {draft.aiResult.missingRequirements.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8F3520]">
                        Potential missing details
                      </h4>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {draft.aiResult.missingRequirements.map((item, idx) => (
                          <div
                            key={`${item.title}-${idx}`}
                            className="rounded-xl bg-[#FFE0D6]/40 border border-[#F7B9A6] p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-[#1D1B2A]">{item.title}</span>
                              <span className="text-[10px] font-semibold text-[#8F3520] bg-white px-2 py-0.5 rounded-full">
                                {item.priority}
                              </span>
                            </div>
                            <p className="text-xs text-[#55526B] mt-1">{item.whyItMatters}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {draft.aiResult.conflicts.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8F3520] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Things to clarify
                      </h4>
                      <div className="space-y-2">
                        {draft.aiResult.conflicts.map((c, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs"
                          >
                            <div className="font-semibold text-amber-900">{c.issue}</div>
                            <div className="text-amber-800 mt-1">{c.recommendation}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {draft.aiResult.suggestedFeatures.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#4B2E8A]">
                        Suggested features (tap to include)
                      </h4>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {draft.aiResult.suggestedFeatures.map((feat, idx) => {
                          const added = draft.approvedAiFeatures.some((f) => f.title === feat.title);
                          return (
                            <div
                              key={`${feat.title}-${idx}`}
                              className={`rounded-xl border p-4 bg-white flex flex-col justify-between gap-3 ${
                                added ? 'border-[#16794B] ring-2 ring-[#DDF4E7]' : 'border-[#CFC0F8]'
                              }`}
                            >
                              <div>
                                <div className="text-sm font-bold text-[#1D1B2A]">{feat.title}</div>
                                <p className="text-xs text-[#55526B] mt-1">{feat.detail}</p>
                                <p className="text-[11px] text-[#4B2E8A] mt-1.5 italic">
                                  Why: {feat.reason}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleAiFeature(feat)}
                                className={`self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  added
                                    ? 'bg-[#DDF4E7] text-[#165A38]'
                                    : 'bg-[#E9DFFF] text-[#4B2E8A] hover:bg-[#DDD0FD]'
                                }`}
                              >
                                {added ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    Added to brief
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    Add to brief
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* STEP 4: STRUCTURED BRIEF PREVIEW */}
        {step === 4 && (
          <div className="space-y-6">
            <section className="card-saas border border-[#B2E3C7] rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#165A38] bg-[#DDF4E7] px-3 py-1 rounded-full mb-2">
                    <FileText className="w-3.5 h-3.5" />
                    Draft Project Brief
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A]">
                    {draft.title.trim() || `${activeConfig.label} Website Brief`}
                  </h2>
                  <p className="text-sm text-[#55526B] mt-1">
                    Review everything we gathered from your visual choices before saving.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[#E9DFFF] text-[#4B2E8A] text-xs font-semibold hover:bg-[#DDD0FD] cursor-pointer"
                >
                  Edit visual style
                </button>
              </div>

              {/* Visual Snapshot */}
              <div className="grid sm:grid-cols-12 gap-4 rounded-2xl bg-[#FFF9F2] border border-slate-200/80 p-4">
                <div className="sm:col-span-4 rounded-xl overflow-hidden border border-slate-200 bg-white aspect-[4/3]">
                  <img
                    src={selectedStyleCard.image}
                    alt={selectedStyleCard.label}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="sm:col-span-8 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#55526B]">
                      Selected Direction
                    </div>
                    <div className="font-display text-lg font-bold text-[#1D1B2A] mt-0.5">
                      {selectedStyleCard.label} · {activeConfig.label}
                    </div>
                    <div className="text-xs text-[#55526B] mt-1">
                      Layout: <span className="font-semibold text-[#1D1B2A]">{draft.selectedLayout}</span>
                      {' · '}
                      Font:{' '}
                      <span className="font-semibold text-[#1D1B2A]">
                        {TYPOGRAPHY_STYLES.find((t) => t.id === draft.typographyStyle)?.label ||
                          draft.typographyStyle}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {draft.paletteColors.map((hex, i) => (
                      <div
                        key={`${hex}-${i}`}
                        className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1"
                      >
                        <span
                          className="w-4 h-4 rounded border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[11px] font-mono text-[#1D1B2A]">{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Brief Sections Grid */}
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { label: 'Objectives', content: structuredBrief.objectives, bg: 'bg-[#DDF4E7]/35', border: 'border-[#B2E3C7]' },
                  { label: 'Suggested Pages', content: structuredBrief.pages, bg: 'bg-[#D9F0FF]/35', border: 'border-[#A7DCFF]' },
                  { label: 'Included Features', content: structuredBrief.features, bg: 'bg-[#E9DFFF]/35', border: 'border-[#CFC0F8]' },
                  { label: 'Design Preferences', content: structuredBrief.designPreferences, bg: 'bg-[#FFE0D6]/35', border: 'border-[#F7B9A6]' },
                  { label: 'Integrations', content: structuredBrief.integrations, bg: 'bg-[#FFF9F2]', border: 'border-slate-200' },
                  { label: 'Deliverables', content: structuredBrief.deliverables, bg: 'bg-[#FFF9F2]', border: 'border-slate-200' },
                  { label: 'Excluded for Now', content: structuredBrief.excludedFeatures, bg: 'bg-[#FFF9F2]', border: 'border-slate-200' },
                  { label: 'Discovery Notes', content: structuredBrief.additionalRequirements, bg: 'bg-[#FFF9F2]', border: 'border-slate-200' },
                ].map((sec) => (
                  <div
                    key={sec.label}
                    className={`rounded-2xl border p-4 ${sec.bg} ${sec.border}`}
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#1D1B2A] mb-1.5">
                      {sec.label}
                    </div>
                    <p className="text-xs sm:text-sm text-[#55526B] whitespace-pre-line leading-relaxed">
                      {sec.content}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* STEP 5: SAVE & INVITE */}
        {step === 5 && (
          <div className="max-w-2xl mx-auto space-y-5">
            <section className="card-saas border border-[#B2E3C7] rounded-3xl p-7 sm:p-9 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div>
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[#165A38] bg-[#DDF4E7] px-3 py-1 rounded-full mb-2">
                  Ready to save
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A]">
                  Save your brief &amp; generate an invite code
                </h2>
                <p className="text-sm text-[#55526B] mt-2 leading-relaxed max-w-lg mx-auto">
                  {isAuthenticated
                    ? 'Save this visual brief into your private BriefReady workspace. Right after saving, you can generate a unique 7-day invite code to share with your freelancer.'
                    : 'Your progress is currently stored only in this browser. Sign in with Google to save it permanently to your private workspace and generate a unique invite code.'}
                </p>
              </div>

              {/* Compact Summary Strip */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[#E9DFFF]/50 border border-[#CFC0F8] p-3">
                  <div className="font-display text-xl font-bold text-[#1D1B2A]">
                    {draft.selectedFeatureIds.length + draft.approvedAiFeatures.length}
                  </div>
                  <div className="text-[11px] font-medium text-[#4B2E8A]">Features</div>
                </div>
                <div className="rounded-2xl bg-[#D9F0FF]/50 border border-[#A7DCFF] p-3">
                  <div className="font-display text-xl font-bold text-[#1D1B2A]">{answeredCount}</div>
                  <div className="text-[11px] font-medium text-[#124F7A]">Answers</div>
                </div>
                <div className="rounded-2xl bg-[#FFE0D6]/50 border border-[#F7B9A6] p-3">
                  <div className="font-display text-xl font-bold text-[#1D1B2A]">
                    {draft.paletteColors.length}
                  </div>
                  <div className="text-[11px] font-medium text-[#8F3520]">Colours</div>
                </div>
              </div>

              <div className="pt-2 flex flex-col items-center gap-3">
                <button
                  type="button"
                  disabled={signingIn || savingToCloud}
                  onClick={handleFinalSave}
                  className="btn-gradient-mint w-full sm:w-auto min-w-[290px] inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl text-white text-base font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingToCloud ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Saving your brief...
                    </>
                  ) : isAuthenticated ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Save Brief &amp; Get Invite Code
                    </>
                  ) : (
                    <>
                      <GoogleIcon className="w-5 h-5" />
                      {signingIn ? 'Signing in...' : 'Sign in with Google & Save Brief'}
                    </>
                  )}
                </button>

                <p className="text-xs text-[#55526B] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#16794B]" />
                  Private workspace — only you and your invited collaborator can access it.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* Bottom Navigation Bar */}
        <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (step === 1 ? onBack() : setStep(step - 1))}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#55526B] hover:text-[#1D1B2A] hover:border-slate-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 1 ? 'Back to home' : 'Previous step'}
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="btn-gradient-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
            >
              Next: {STEPS[step].short}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </main>

      {/* Style Preview Lightbox */}
      {zoomStyle && (
        <div
          className="fixed inset-0 z-50 bg-[#1D1B2A]/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomStyle(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-3xl overflow-hidden border border-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1D1B2A]">{zoomStyle.label}</h3>
                <p className="text-xs text-[#55526B]">
                  {zoomStyle.mood} &middot; Reference inspiration only, not a final design
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomStyle(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl text-[#55526B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-100 max-h-[65vh] overflow-auto">
              <img src={zoomStyle.image} alt={zoomStyle.label} className="w-full h-auto block" />
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-[#FFF9F2]">
              <span className="text-xs text-[#55526B]">{zoomStyle.desc}</span>
              <button
                type="button"
                onClick={() => {
                  updateDraft({
                    selectedStyleId: zoomStyle.id,
                    selectedStyleLabel: zoomStyle.label,
                    selectedStylePresetRef: zoomStyle.presetRef,
                  });
                  setZoomStyle(null);
                }}
                className="btn-gradient-primary px-5 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Use this style
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
