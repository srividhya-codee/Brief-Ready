export type WebsiteTypeId =
  | 'bakery'
  | 'tailoring'
  | 'custom'
  | 'ecommerce'
  | 'restaurant'
  | 'educational'
  | 'portfolio'
  | 'business';

export interface WebsiteTypeConfig {
  id: WebsiteTypeId;
  label: string;
  phase: 'first' | 'later';
  tagline: string;
  questions: Array<{ id: string; prompt: string; priority: 'High' | 'Medium' | 'Low' }>;
  designs: Array<{ id: string; name: string; mood: string }>;
  features: Array<{ id: string; name: string; reason: string }>;
}

/**
 * Modular configuration for all website types in the BriefReady plan.
 * Stage 1 stores project.websiteType = 'custom' by default; full visual showcase
 * and question workflows unlock in later stages.
 */
export const WEBSITE_TYPES: Record<WebsiteTypeId, WebsiteTypeConfig> = {
  bakery: {
    id: 'bakery',
    label: 'Bakery',
    phase: 'first',
    tagline: 'Menus, custom cake inquiries, pickup slots, and seasonal specials.',
    questions: [
      { id: 'bakery-ordering', prompt: 'Do customers order online or only request custom cakes?', priority: 'High' },
      { id: 'bakery-allergens', prompt: 'Should menu items display allergen or dietary tags?', priority: 'High' },
      { id: 'bakery-pickup', prompt: 'How far in advance must pickup or delivery orders be placed?', priority: 'Medium' },
    ],
    designs: [
      { id: 'bakery-warm-oven', name: 'Warm Hearth Editorial', mood: 'Tactile, cozy, photo-forward' },
      { id: 'bakery-minimal-menu', name: 'Minimal Menu Board', mood: 'Crisp, fast to browse on phones' },
    ],
    features: [
      { id: 'bakery-menu', name: 'Daily menu with prices', reason: 'Cuts down repetitive phone calls asking what is available.' },
      { id: 'bakery-cake-form', name: 'Custom cake quote form', reason: 'Captures servings, date, flavor, and reference note upfront.' },
    ],
  },
  tailoring: {
    id: 'tailoring',
    label: 'Tailoring',
    phase: 'first',
    tagline: 'Service pricing, fitting bookings, before/after gallery, and measurements.',
    questions: [
      { id: 'tailor-booking', prompt: 'Do clients book fittings by time slot or walk in?', priority: 'High' },
      { id: 'tailor-pricing', prompt: 'Should alteration prices be listed as fixed or starting-from ranges?', priority: 'High' },
      { id: 'tailor-turnaround', prompt: 'Do you offer express turnaround options?', priority: 'Medium' },
    ],
    designs: [
      { id: 'tailor-atelier', name: 'Atelier Lookbook', mood: 'Refined, structured, calm typography' },
      { id: 'tailor-direct', name: 'Quick Alteration Desk', mood: 'Clear pricing and instant booking CTA' },
    ],
    features: [
      { id: 'tailor-price-guide', name: 'Alteration price guide', reason: 'Sets honest cost expectations before customers visit.' },
      { id: 'tailor-appointment', name: 'Fitting appointment booking', reason: 'Prevents double-bookings during busy weekends.' },
    ],
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    phase: 'first',
    tagline: 'Tailored website brief starting from your project goals.',
    questions: [
      { id: 'custom-goal', prompt: 'What single action should most visitors take on the site?', priority: 'High' },
      { id: 'custom-pages', prompt: 'Which pages are essential for the first launch?', priority: 'High' },
      { id: 'custom-content', prompt: 'Who is writing the text and supplying images?', priority: 'Medium' },
    ],
    designs: [
      { id: 'custom-swiss', name: 'Clean Editorial Grid', mood: 'Balanced, trustworthy, scannable' },
      { id: 'custom-studio', name: 'Warm Studio Layout', mood: 'Approachable, distinctive, human' },
    ],
    features: [
      { id: 'custom-contact', name: 'Structured inquiry form', reason: 'Captures complete requests instead of vague emails.' },
      { id: 'custom-mobile', name: 'Mobile-first responsive layout', reason: 'Ensures readability on phones and desktops alike.' },
    ],
  },
  ecommerce: {
    id: 'ecommerce',
    label: 'E-commerce',
    phase: 'later',
    tagline: 'Product catalog, checkout, shipping rules, and inventory.',
    questions: [],
    designs: [],
    features: [],
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant',
    phase: 'later',
    tagline: 'Menu sections, hours, table reservations, and directions.',
    questions: [],
    designs: [],
    features: [],
  },
  educational: {
    id: 'educational',
    label: 'Educational',
    phase: 'later',
    tagline: 'Courses, schedules, enrollment forms, and resources.',
    questions: [],
    designs: [],
    features: [],
  },
  portfolio: {
    id: 'portfolio',
    label: 'Portfolio',
    phase: 'later',
    tagline: 'Curated case studies, credentials, and inquiry flow.',
    questions: [],
    designs: [],
    features: [],
  },
  business: {
    id: 'business',
    label: 'Business',
    phase: 'later',
    tagline: 'Service overview, credibility markers, and lead capture.',
    questions: [],
    designs: [],
    features: [],
  },
};

export const INITIAL_WEBSITE_TYPE_LIST: WebsiteTypeConfig[] = Object.values(WEBSITE_TYPES).filter(
  (t) => t.phase === 'first'
);
