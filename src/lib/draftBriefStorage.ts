import { DESIGN_PALETTE_PRESETS, TYPOGRAPHY_STYLES, WEBSITE_TYPES, type WebsiteTypeId } from '../config/websiteTypes';
import { BRIEF_FEATURE_OPTIONS, BRIEF_STYLES_BY_DOMAIN } from '../config/briefCatalog';
import type { BriefIntelligenceResult } from '../types';

export const DRAFT_STORAGE_KEY = 'briefready_draft_brief_v1';

export interface DraftBriefData {
  websiteType: WebsiteTypeId;
  title: string;
  description: string;
  businessSummary: string;
  targetAudience: string;
  primaryGoal: string;
  selectedStyleId: string;
  selectedStyleLabel: string;
  selectedStylePresetRef: string;
  selectedLayout: string;
  paletteColors: string[];
  typographyStyle: string;
  selectedFeatureIds: string[];
  discoveryAnswers: Record<string, string>;
  approvedAiFeatures: Array<{ title: string; detail: string; reason: string }>;
  aiResult: BriefIntelligenceResult | null;
  currentStep: number;
  updatedAt: number;
}

export function createDefaultDraft(initialType: WebsiteTypeId = 'bakery'): DraftBriefData {
  const firstStyle = BRIEF_STYLES_BY_DOMAIN[initialType]?.[0] || BRIEF_STYLES_BY_DOMAIN.custom[0];
  return {
    websiteType: initialType,
    title: '',
    description: '',
    businessSummary: '',
    targetAudience: '',
    primaryGoal: '',
    selectedStyleId: firstStyle.id,
    selectedStyleLabel: firstStyle.label,
    selectedStylePresetRef: firstStyle.presetRef,
    selectedLayout: 'Split hero layout',
    paletteColors: [...DESIGN_PALETTE_PRESETS[0].colors],
    typographyStyle: TYPOGRAPHY_STYLES[0].id,
    selectedFeatureIds: ['photo-gallery', 'contact-form'],
    discoveryAnswers: {},
    approvedAiFeatures: [],
    aiResult: null,
    currentStep: 1,
    updatedAt: Date.now(),
  };
}

export function loadDraftBrief(): DraftBriefData | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftBriefData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const fallback = createDefaultDraft(
      parsed.websiteType && WEBSITE_TYPES[parsed.websiteType] ? parsed.websiteType : 'bakery'
    );
    return {
      ...fallback,
      ...parsed,
      paletteColors: Array.isArray(parsed.paletteColors) && parsed.paletteColors.length >= 3
        ? parsed.paletteColors
        : fallback.paletteColors,
      selectedFeatureIds: Array.isArray(parsed.selectedFeatureIds)
        ? parsed.selectedFeatureIds
        : fallback.selectedFeatureIds,
      discoveryAnswers: parsed.discoveryAnswers && typeof parsed.discoveryAnswers === 'object'
        ? parsed.discoveryAnswers
        : {},
      approvedAiFeatures: Array.isArray(parsed.approvedAiFeatures)
        ? parsed.approvedAiFeatures
        : [],
    };
  } catch {
    return null;
  }
}

export function saveDraftBrief(draft: DraftBriefData): void {
  try {
    const next: DraftBriefData = { ...draft, updatedAt: Date.now() };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function clearDraftBrief(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function hasMeaningfulDraft(draft: DraftBriefData | null): boolean {
  if (!draft) return false;
  return Boolean(
    draft.title.trim() ||
    draft.description.trim() ||
    draft.businessSummary.trim() ||
    Object.keys(draft.discoveryAnswers).length > 0 ||
    draft.approvedAiFeatures.length > 0
  );
}

export function buildStructuredBriefFields(draft: DraftBriefData) {
  const siteType = WEBSITE_TYPES[draft.websiteType] || WEBSITE_TYPES.custom;
  const aiDraft = draft.aiResult?.projectBriefDraft;

  const pickedFeatures = draft.selectedFeatureIds
    .map((id) => BRIEF_FEATURE_OPTIONS.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => `- ${f.label}: ${f.desc}`);

  const aiAddedLines = draft.approvedAiFeatures.map(
    (f) => `- ${f.title} (AI suggestion — approved to include): ${f.detail}`
  );

  const answersText = Object.entries(draft.discoveryAnswers)
    .filter(([, ans]) => ans.trim())
    .map(([qId, ans]) => {
      const qObj = siteType.questions.find((q) => q.id === qId);
      return `- ${qObj ? qObj.prompt : qId}: ${ans}`;
    })
    .join('\n');

  const fontLabel =
    TYPOGRAPHY_STYLES.find((t) => t.id === draft.typographyStyle)?.label || draft.typographyStyle;

  const integrations: string[] = [];
  if (draft.selectedFeatureIds.includes('online-payments')) integrations.push('Payment gateway (cards / UPI / wallets)');
  if (draft.selectedFeatureIds.includes('whatsapp-chat')) integrations.push('WhatsApp chat link');
  if (draft.selectedFeatureIds.includes('map-hours')) integrations.push('Google Maps embed');
  if (draft.selectedFeatureIds.includes('contact-form')) integrations.push('Email inquiry notification');
  if (draft.selectedFeatureIds.includes('appointment-booking')) integrations.push('Booking calendar / confirmation alerts');

  const objectives =
    aiDraft?.objectives?.trim() ||
    [
      draft.primaryGoal.trim() ? `Primary goal: ${draft.primaryGoal.trim()}` : `Create a clear, mobile-friendly ${siteType.label.toLowerCase()} website.`,
      draft.targetAudience.trim() ? `Audience: ${draft.targetAudience.trim()}` : '',
      draft.businessSummary.trim() || draft.description.trim(),
    ]
      .filter(Boolean)
      .join('\n');

  const pages =
    aiDraft?.pages?.trim() ||
    [
      'Home',
      draft.websiteType === 'bakery' || draft.websiteType === 'restaurant'
        ? 'Menu / Offerings'
        : draft.websiteType === 'ecommerce'
          ? 'Shop / Products'
          : draft.websiteType === 'portfolio'
            ? 'Work / Portfolio'
            : 'Services',
      'About',
      draft.selectedFeatureIds.includes('photo-gallery') ? 'Gallery' : '',
      'Contact',
    ]
      .filter(Boolean)
      .join(', ');

  const features =
    [...pickedFeatures, ...aiAddedLines].join('\n') ||
    aiDraft?.features?.trim() ||
    'To be finalized during collaborator review.';

  const designPreferences = [
    `Style inspiration: ${draft.selectedStyleLabel} (${siteType.label})`,
    `Layout: ${draft.selectedLayout}`,
    `Typography: ${fontLabel}`,
    `Colours: ${draft.paletteColors.join(', ')}`,
    aiDraft?.designPreferences?.trim() || '',
  ]
    .filter(Boolean)
    .join('\n');

  const deliverables =
    aiDraft?.deliverables?.trim() ||
    'Responsive website (desktop & mobile), visual review round, basic SEO tags, and launch handover.';

  const excludedFeatures =
    aiDraft?.excludedFeatures?.trim() ||
    'Custom mobile apps, paid ad campaigns, and ongoing photography (unless added later via Change Impact Tracker).';

  const additionalRequirements = answersText
    ? `Discovery Answers:\n${answersText}`
    : 'Client and freelancer can confirm launch date, text/photo handover, and revision limits here.';

  return {
    objectives,
    pages,
    features,
    designPreferences,
    integrations: integrations.length > 0 ? integrations.join(', ') : aiDraft?.integrations || 'None specified yet',
    deliverables,
    excludedFeatures,
    additionalRequirements,
  };
}
