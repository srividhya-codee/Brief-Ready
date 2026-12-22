export type WebsiteTypeId =
  | 'bakery'
  | 'tailoring'
  | 'ecommerce'
  | 'restaurant'
  | 'portfolio'
  | 'business'
  | 'educational'
  | 'custom';

export interface WebsiteTypeConfig {
  id: WebsiteTypeId;
  label: string;
  phase: 'first' | 'later';
  tagline: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  questions: Array<{ id: string; prompt: string; priority: 'High' | 'Medium' | 'Low'; options: string[] }>;
  designs: Array<{ id: string; name: string; mood: string }>;
  features: Array<{ id: string; name: string; reason: string }>;
}

export const WEBSITE_TYPES: Record<WebsiteTypeId, WebsiteTypeConfig> = {
  bakery: {
    id: 'bakery',
    label: 'Bakery',
    phase: 'first',
    tagline: 'Menus, custom cake inquiries, online ordering, delivery & pickup slots.',
    accentBg: 'bg-[#FFE0D6]',
    accentBorder: 'border-[#F7B9A6]',
    accentText: 'text-[#8F3520]',
    questions: [
      {
        id: 'bakery-ordering',
        prompt: 'Do customers order products online or only request custom cakes?',
        priority: 'High',
        options: ['Online product ordering', 'Custom cake quote form only', 'Both ordering and quotes'],
      },
      {
        id: 'bakery-delivery',
        prompt: 'Do you need delivery zones or store pickup scheduling?',
        priority: 'High',
        options: ['Pickup only', 'Local delivery + pickup', 'Not sure yet'],
      },
      {
        id: 'bakery-payment',
        prompt: 'Should customers pay online when placing an order?',
        priority: 'High',
        options: ['Online payment required', 'Pay on pickup', 'Deposit for custom cakes'],
      },
      {
        id: 'bakery-categories',
        prompt: 'How should bakery items be organized?',
        priority: 'Medium',
        options: ['Cakes / Breads / Pastries', 'Allergen & dietary tags', 'Seasonal specials'],
      },
    ],
    designs: [
      { id: 'bakery-warm-oven', name: 'Warm Hearth Editorial', mood: 'Cozy, photo-forward, welcoming' },
      { id: 'bakery-minimal-menu', name: 'Clean Menu Board', mood: 'Fast to browse on phones' },
    ],
    features: [
      { id: 'bakery-menu', name: 'Product categories & menu with prices', reason: 'Helps shoppers browse cakes, breads, and pastries without calling.' },
      { id: 'bakery-cake-form', name: 'Custom cake quote form', reason: 'Captures servings, event date, flavor, and reference image upfront.' },
      { id: 'bakery-pickup-slots', name: 'Pickup & delivery scheduler', reason: 'Prevents last-minute order overload during busy weekends.' },
      { id: 'bakery-allergens', name: 'Allergen & dietary badges', reason: 'Builds trust for nut-free, eggless, or gluten-free buyers.' },
    ],
  },
  tailoring: {
    id: 'tailoring',
    label: 'Tailoring',
    phase: 'first',
    tagline: 'Service pricing, fitting bookings, fabric showcase & measurement requests.',
    accentBg: 'bg-[#E9DFFF]',
    accentBorder: 'border-[#CFC0F8]',
    accentText: 'text-[#4B2E8A]',
    questions: [
      {
        id: 'tailor-booking',
        prompt: 'Do clients book fittings by time slot or walk in?',
        priority: 'High',
        options: ['Online time-slot booking', 'WhatsApp / call inquiry', 'Walk-in hours only'],
      },
      {
        id: 'tailor-pricing',
        prompt: 'Should alteration prices be fixed or starting-from ranges?',
        priority: 'High',
        options: ['Fixed price list', 'Starting-from ranges', 'Quote after inspection'],
      },
      {
        id: 'tailor-gallery',
        prompt: 'Do you want to showcase before/after photos or bridal work?',
        priority: 'Medium',
        options: ['Yes, photo gallery', 'Fabric lookbook only', 'Skip gallery for now'],
      },
    ],
    designs: [
      { id: 'tailor-atelier', name: 'Atelier Lookbook', mood: 'Refined, structured, calm typography' },
      { id: 'tailor-direct', name: 'Quick Alteration Desk', mood: 'Clear pricing and instant booking' },
    ],
    features: [
      { id: 'tailor-price-guide', name: 'Alteration price guide', reason: 'Sets honest expectations before customers visit the shop.' },
      { id: 'tailor-appointment', name: 'Fitting appointment booking', reason: 'Prevents double-bookings during wedding and festival seasons.' },
      { id: 'tailor-measurements', name: 'Measurement guide checklist', reason: 'Helps remote clients submit accurate sizing notes.' },
    ],
  },
  ecommerce: {
    id: 'ecommerce',
    label: 'Online Shop',
    phase: 'first',
    tagline: 'Product catalog, shopping cart, checkout, shipping rules & inventory.',
    accentBg: 'bg-[#DDF4E7]',
    accentBorder: 'border-[#B2E3C7]',
    accentText: 'text-[#165A38]',
    questions: [
      {
        id: 'shop-size',
        prompt: 'Roughly how many products will you list at launch?',
        priority: 'High',
        options: ['Under 25 products', '25–150 products', '150+ products'],
      },
      {
        id: 'shop-payment',
        prompt: 'Which payment methods should checkout support?',
        priority: 'High',
        options: ['Cards & UPI / wallets', 'Cash on delivery too', 'Invoice / bank transfer'],
      },
      {
        id: 'shop-shipping',
        prompt: 'How do you plan to handle shipping?',
        priority: 'Medium',
        options: ['Flat rate shipping', 'Free over an amount', 'Local pickup only'],
      },
    ],
    designs: [
      { id: 'shop-clean-grid', name: 'Minimal Product Grid', mood: 'Bright, crisp, easy to shop' },
      { id: 'shop-story', name: 'Editorial Storefront', mood: 'Brand storytelling + featured drops' },
    ],
    features: [
      { id: 'shop-filters', name: 'Category & price filters', reason: 'Helps shoppers find the right product in seconds.' },
      { id: 'shop-cart', name: 'Cart & secure checkout', reason: 'Lets customers complete purchases smoothly on mobile.' },
      { id: 'shop-tracking', name: 'Order confirmation emails', reason: 'Reduces "where is my order?" support messages.' },
    ],
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant',
    phase: 'first',
    tagline: 'Digital menu, table reservations, opening hours & directions.',
    accentBg: 'bg-[#FFE0D6]',
    accentBorder: 'border-[#F7B9A6]',
    accentText: 'text-[#8F3520]',
    questions: [
      {
        id: 'rest-reserve',
        prompt: 'Do guests book tables online or only call?',
        priority: 'High',
        options: ['Online table booking', 'Call / WhatsApp button', 'No reservations needed'],
      },
      {
        id: 'rest-menu',
        prompt: 'How often does your food menu change?',
        priority: 'Medium',
        options: ['Rarely changes', 'Daily or weekly specials', 'Seasonal menu'],
      },
    ],
    designs: [
      { id: 'rest-bistro', name: 'Cozy Neighborhood Table', mood: 'Warm, appetizing, rich imagery' },
      { id: 'rest-quick', name: 'Fast Mobile Menu', mood: 'Clear categories, map & call CTA' },
    ],
    features: [
      { id: 'rest-digital-menu', name: 'Searchable food & drink menu', reason: 'Readable on phones without zooming into PDFs.' },
      { id: 'rest-reservations', name: 'Table reservation request', reason: 'Fills weekend seats with clear guest counts and times.' },
      { id: 'rest-hours-map', name: 'Hours, parking & map link', reason: 'Answers the top three visitor questions immediately.' },
    ],
  },
  portfolio: {
    id: 'portfolio',
    label: 'Portfolio',
    phase: 'first',
    tagline: 'Curated project gallery, about section, testimonials & inquiry form.',
    accentBg: 'bg-[#D9F0FF]',
    accentBorder: 'border-[#A7DCFF]',
    accentText: 'text-[#124F7A]',
    questions: [
      {
        id: 'port-goal',
        prompt: 'What should visitors do after viewing your work?',
        priority: 'High',
        options: ['Send an inquiry message', 'Book an intro call', 'Download CV / resume'],
      },
      {
        id: 'port-count',
        prompt: 'How many finished projects do you have ready to show?',
        priority: 'Medium',
        options: ['3–6 showcase projects', '7–15 projects', 'Still gathering photos'],
      },
    ],
    designs: [
      { id: 'port-editorial', name: 'Gallery Grid', mood: 'Clean, spacious, visual-first' },
      { id: 'port-story', name: 'Case Study Storyteller', mood: 'Explains process and results' },
    ],
    features: [
      { id: 'port-gallery', name: 'Filterable work showcase', reason: 'Lets clients quickly scan relevant past work.' },
      { id: 'port-contact', name: 'Simple inquiry form', reason: 'Captures project goals, budget range, and timeline.' },
    ],
  },
  business: {
    id: 'business',
    label: 'Business & Clinic',
    phase: 'first',
    tagline: 'Services overview, trust badges, appointment booking & contact details.',
    accentBg: 'bg-[#D9F0FF]',
    accentBorder: 'border-[#A7DCFF]',
    accentText: 'text-[#124F7A]',
    questions: [
      {
        id: 'biz-action',
        prompt: 'What is the main action a new visitor should take?',
        priority: 'High',
        options: ['Book an appointment', 'Request a quote', 'Call or visit location'],
      },
      {
        id: 'biz-trust',
        prompt: 'What builds the most trust for your customers?',
        priority: 'Medium',
        options: ['Reviews & testimonials', 'Team credentials', 'Before/after results'],
      },
    ],
    designs: [
      { id: 'biz-friendly', name: 'Calm & Trustworthy', mood: 'Clear services, bright & welcoming' },
      { id: 'biz-modern', name: 'Bold Service Overview', mood: 'Direct value pitch and fast booking' },
    ],
    features: [
      { id: 'biz-services', name: 'Structured service cards', reason: 'Explains offerings in plain language anyone can scan.' },
      { id: 'biz-booking', name: 'Appointment / callback form', reason: 'Turns website visitors into confirmed inquiries.' },
      { id: 'biz-reviews', name: 'Customer reviews section', reason: 'Provides instant credibility for first-time clients.' },
    ],
  },
  educational: {
    id: 'educational',
    label: 'Educational',
    phase: 'first',
    tagline: 'Courses, schedules, enrollment forms, instructor bios & resources.',
    accentBg: 'bg-[#E9DFFF]',
    accentBorder: 'border-[#CFC0F8]',
    accentText: 'text-[#4B2E8A]',
    questions: [
      {
        id: 'edu-mode',
        prompt: 'Are classes delivered online, in person, or both?',
        priority: 'High',
        options: ['Online courses', 'In-person workshops', 'Hybrid / both'],
      },
      {
        id: 'edu-enroll',
        prompt: 'How do students sign up?',
        priority: 'High',
        options: ['Enrollment inquiry form', 'Online paid signup', 'Free trial booking'],
      },
    ],
    designs: [
      { id: 'edu-campus', name: 'Structured Course Hub', mood: 'Friendly, organized, easy to navigate' },
    ],
    features: [
      { id: 'edu-catalog', name: 'Course list & syllabus preview', reason: 'Answers what students will learn before they enroll.' },
      { id: 'edu-signup', name: 'Student inquiry & batch form', reason: 'Collects preferred schedule and contact info cleanly.' },
    ],
  },
  custom: {
    id: 'custom',
    label: 'Custom Website',
    phase: 'first',
    tagline: 'Tailored website brief starting from your unique business idea.',
    accentBg: 'bg-[#DDF4E7]',
    accentBorder: 'border-[#B2E3C7]',
    accentText: 'text-[#165A38]',
    questions: [
      {
        id: 'custom-goal',
        prompt: 'What single action should most visitors take on the site?',
        priority: 'High',
        options: ['Contact or inquire', 'Book a service', 'Read or browse info'],
      },
      {
        id: 'custom-pages',
        prompt: 'Which pages are essential for the first launch?',
        priority: 'High',
        options: ['Single landing page', '3–5 core pages', '6+ pages'],
      },
      {
        id: 'custom-content',
        prompt: 'Who is writing the text and supplying images?',
        priority: 'Medium',
        options: ['Client provides all', 'Freelancer helps draft', 'Need stock / generated images'],
      },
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
};

export const WEBSITE_TYPE_LIST: WebsiteTypeConfig[] = Object.values(WEBSITE_TYPES);

export const DESIGN_PALETTE_PRESETS = [
  { id: 'calm-pastel', name: 'Calm Pastel', colors: ['#E9DFFF', '#D9F0FF', '#DDF4E7', '#FFF9F2'] },
  { id: 'warm-bakery', name: 'Warm Hearth', colors: ['#FFE0D6', '#FDE68A', '#FFF9F2', '#7C2D12'] },
  { id: 'atelier-ink', name: 'Atelier Studio', colors: ['#E9DFFF', '#F5F3FF', '#1E1B2E', '#B45309'] },
  { id: 'fresh-mint', name: 'Fresh Mint', colors: ['#DDF4E7', '#A7F3D0', '#0F766E', '#FFFFFF'] },
  { id: 'ocean-sky', name: 'Ocean Sky', colors: ['#D9F0FF', '#BAE6FD', '#0369A1', '#F8FAFC'] },
  { id: 'coral-pop', name: 'Coral Studio', colors: ['#FFE0D6', '#FECDD3', '#BE123C', '#FFF9F2'] },
] as const;

export const TYPOGRAPHY_STYLES = [
  { id: 'modern-friendly', label: 'Modern & Friendly', preview: 'Clean rounded headlines with calm easy reading.', fontClass: 'font-display' },
  { id: 'classic-editorial', label: 'Classic Editorial', preview: 'Timeless, warm boutique look for craft brands.', fontClass: 'font-serif' },
  { id: 'minimal-crisp', label: 'Minimal & Crisp', preview: 'Sharp spacing ideal for portfolios and tech.', fontClass: 'font-sans tracking-tight' },
  { id: 'bold-clear', label: 'Bold & Clear', preview: 'High readability with strong action headings.', fontClass: 'font-display font-bold' },
] as const;

export const PROJECT_STAGES = [
  { num: 1, key: 'connect', short: 'Connect', title: 'Connect & Invite', desc: 'Link client and freelancer privately', bg: 'bg-[#DDF4E7]', text: 'text-[#165A38]', border: 'border-[#B2E3C7]' },
  { num: 2, key: 'discovery', short: 'Discovery', title: 'Business Discovery', desc: 'Website type, goals & simple Q&A', bg: 'bg-[#FFE0D6]', text: 'text-[#8F3520]', border: 'border-[#F7B9A6]' },
  { num: 3, key: 'dna', short: 'Design DNA', title: 'Design DNA', desc: 'Inspiration, colours, fonts & likes', bg: 'bg-[#E9DFFF]', text: 'text-[#4B2E8A]', border: 'border-[#CFC0F8]' },
  { num: 4, key: 'battle', short: 'Compare', title: 'Design Comparison', desc: 'Design A vs B & feedback pins', bg: 'bg-[#D9F0FF]', text: 'text-[#124F7A]', border: 'border-[#A7DCFF]' },
  { num: 5, key: 'ai', short: 'AI Brief', title: 'AI Brief Intelligence', desc: 'Find gaps, conflicts & smart ideas', bg: 'bg-[#E9DFFF]', text: 'text-[#4B2E8A]', border: 'border-[#CFC0F8]' },
  { num: 6, key: 'scope', short: 'Scope', title: 'Requirements & Scope', desc: 'Shared checklist, chat & comments', bg: 'bg-[#D9F0FF]', text: 'text-[#124F7A]', border: 'border-[#A7DCFF]' },
  { num: 7, key: 'approve', short: 'Approve', title: 'Mutual Approval', desc: 'Review and lock Scope Agreement', bg: 'bg-[#DDF4E7]', text: 'text-[#165A38]', border: 'border-[#B2E3C7]' },
  { num: 8, key: 'changes', short: 'Changes', title: 'Handover & Changes', desc: 'Track post-lock change requests', bg: 'bg-[#FFE0D6]', text: 'text-[#8F3520]', border: 'border-[#F7B9A6]' },
] as const;
