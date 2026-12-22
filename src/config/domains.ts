export type ProjectDomain =
  | 'Website'
  | 'Mobile App'
  | 'Graphic Design'
  | 'Video Editing'
  | 'Content Writing';

export interface DomainConfig {
  id: ProjectDomain;
  label: string;
  tagline: string;
  exampleMessage: string;
  commonVagueTerms: string[];
  questions: {
    question: string;
    priority: 'High' | 'Medium' | 'Low';
    reason: string;
  }[];
  checklist: {
    label: string;
    category: string;
    whyItMatters: string;
  }[];
}

export const DOMAIN_LIST: ProjectDomain[] = [
  'Website',
  'Mobile App',
  'Graphic Design',
  'Video Editing',
  'Content Writing',
];

export const DOMAIN_CONFIGS: Record<ProjectDomain, DomainConfig> = {
  Website: {
    id: 'Website',
    label: 'Website',
    tagline: 'Marketing sites, web apps, storefronts, and landing pages',
    exampleMessage:
      'We need a modern, super fast website for our bakery that looks great on phones and helps us get more catering orders ASAP. Users should be able to browse menus and reach out easily. Keep it simple to update later.',
    commonVagueTerms: ['modern', 'fast', 'clean', 'ASAP', 'mobile-friendly', 'simple to update', 'SEO-friendly', 'scalable'],
    questions: [
      {
        question: 'Which exact pages and user flows are included in version 1?',
        priority: 'High',
        reason: 'Prevents scope creep from unlisted pages like blog, careers, or customer portals.',
      },
      {
        question: 'Who is responsible for providing final copy, photography, and brand assets?',
        priority: 'High',
        reason: 'Missing content is the most common cause of website launch delays.',
      },
      {
        question: 'How should leads or orders be captured (email form, CRM webhook, checkout)?',
        priority: 'High',
        reason: 'Determines backend integration, spam protection, and payment compliance.',
      },
      {
        question: 'Do non-technical staff need a CMS to edit content after launch?',
        priority: 'Medium',
        reason: 'Affects hosting stack, build effort, and handoff training.',
      },
      {
        question: 'What measurable launch target defines "fast" (e.g., Lighthouse >= 90 on mobile)?',
        priority: 'Medium',
        reason: 'Replaces subjective wording with a testable acceptance criterion.',
      },
      {
        question: 'Which domain registrar, hosting account, and analytics tools will be used?',
        priority: 'Low',
        reason: 'Clarifies deployment ownership and recurring infrastructure bills.',
      },
    ],
    checklist: [
      { label: 'Sitemap and exact page count confirmed', category: 'Scope', whyItMatters: 'Defines total design and engineering surface.' },
      { label: 'Responsive breakpoints agreed (mobile, tablet, desktop)', category: 'UX', whyItMatters: 'Ensures layout QA targets are explicit.' },
      { label: 'Content ownership (copy, images, icons) assigned', category: 'Assets', whyItMatters: 'Avoids blocked milestones waiting on media.' },
      { label: 'Forms, CRM, or payment integrations specified', category: 'Integrations', whyItMatters: 'Captures API credentials and edge cases early.' },
      { label: 'CMS / editing permissions defined', category: 'Operations', whyItMatters: 'Prevents unexpected admin panel work.' },
      { label: 'Performance and accessibility acceptance criteria set', category: 'Quality', whyItMatters: 'Makes "fast" and "accessible" objectively testable.' },
      { label: 'Hosting, DNS, SSL, and post-launch support clarified', category: 'Launch', whyItMatters: 'Sets clear handoff boundaries.' },
    ],
  },
  'Mobile App': {
    id: 'Mobile App',
    label: 'Mobile App',
    tagline: 'iOS, Android, and cross-platform consumer or internal apps',
    exampleMessage:
      'Build us a sleek fitness tracking app for iOS and Android where members log workouts, get reminders, and see progress charts. Needs to work offline too and feel really smooth. Launch before next quarter if possible.',
    commonVagueTerms: ['smooth', 'intuitive', 'offline', 'real-time', 'next quarter', 'secure', 'cross-platform'],
    questions: [
      {
        question: 'Must version 1 launch on both iOS and Android simultaneously, or one platform first?',
        priority: 'High',
        reason: 'Doubles store submission, QA matrix, and device testing scope.',
      },
      {
        question: 'Which authentication methods are required (Google, Apple, email/password, SSO)?',
        priority: 'High',
        reason: 'Impacts App Store review rules (e.g., Sign in with Apple) and backend setup.',
      },
      {
        question: 'Which exact data must work offline, and how should sync conflicts be resolved?',
        priority: 'High',
        reason: 'True offline sync dramatically increases state-management complexity.',
      },
      {
        question: 'Will the client provide Apple Developer and Google Play Console accounts?',
        priority: 'Medium',
        reason: 'Store approval requires organization verification that can take weeks.',
      },
      {
        question: 'What push notification triggers and user preferences are in scope?',
        priority: 'Medium',
        reason: 'Defines background messaging infrastructure and OS permission flows.',
      },
      {
        question: 'Are minimum OS versions and target devices defined?',
        priority: 'Low',
        reason: 'Sets clear QA coverage boundaries.',
      },
    ],
    checklist: [
      { label: 'Target platforms & minimum OS versions agreed', category: 'Scope', whyItMatters: 'Prevents surprise legacy-device bugs.' },
      { label: 'Core screens and navigation map signed off', category: 'UX', whyItMatters: 'Locks screen count before coding.' },
      { label: 'Sign-in, account deletion, and privacy compliance specified', category: 'Compliance', whyItMatters: 'Required for App Store and Play Store approval.' },
      { label: 'Offline behavior and sync rules documented', category: 'Data', whyItMatters: 'Eliminates ambiguous edge-case expectations.' },
      { label: 'Push notification events listed', category: 'Engagement', whyItMatters: 'Clarifies server-side scheduling needs.' },
      { label: 'Store submission ownership and assets assigned', category: 'Launch', whyItMatters: 'Avoids blocked release reviews.' },
    ],
  },
  'Graphic Design': {
    id: 'Graphic Design',
    label: 'Graphic Design',
    tagline: 'Brand identities, decks, packaging, social kits, and print',
    exampleMessage:
      'We need a fresh, bold visual identity for our coffee roaster—logo, bag packaging, and some social templates. Something minimal yet warm that stands out on shelves. Need drafts soon for our distributor pitch.',
    commonVagueTerms: ['fresh', 'bold', 'minimal yet warm', 'stands out', 'some templates', 'soon', 'high-end'],
    questions: [
      {
        question: 'What exact deliverables, sizes, and aspect ratios are included?',
        priority: 'High',
        reason: 'Defines concrete output count instead of open-ended "some templates".',
      },
      {
        question: 'How many initial concept directions and revision rounds are included?',
        priority: 'High',
        reason: 'Prevents endless iteration cycles before final sign-off.',
      },
      {
        question: 'Are print specs (bleed, CMYK, dielines, paper stock) finalized by the printer?',
        priority: 'High',
        reason: 'Incorrect packaging dielines cause costly re-prints.',
      },
      {
        question: 'Which final file formats and editable source files must be delivered?',
        priority: 'Medium',
        reason: 'Distinguishes export-only packages from Figma/AI source ownership.',
      },
      {
        question: 'Are stock fonts, licensed illustrations, or photography budgeted separately?',
        priority: 'Medium',
        reason: 'Commercial font licenses can add unexpected costs.',
      },
      {
        question: 'Who holds final sign-off authority for feedback consolidation?',
        priority: 'Low',
        reason: 'Avoids conflicting direction from multiple stakeholders.',
      },
    ],
    checklist: [
      { label: 'Exact deliverable list with counts and dimensions', category: 'Scope', whyItMatters: 'Replaces vague asset requests with clear outputs.' },
      { label: 'Number of concepts and revision rounds capped', category: 'Process', whyItMatters: 'Protects schedule and budget.' },
      { label: 'Color profiles (RGB vs CMYK / Pantone) confirmed', category: 'Production', whyItMatters: 'Guarantees accurate screen and print output.' },
      { label: 'Print dielines and bleed requirements attached', category: 'Production', whyItMatters: 'Prevents printer rejection.' },
      { label: 'Source files & font licensing terms agreed', category: 'Licensing', whyItMatters: 'Clarifies IP and commercial usage rights.' },
      { label: 'Reference moodboard and "avoid" list shared', category: 'Direction', whyItMatters: 'Translates "fresh" or "bold" into visual anchors.' },
    ],
  },
  'Video Editing': {
    id: 'Video Editing',
    label: 'Video Editing',
    tagline: 'Product demos, YouTube episodes, social reels, and ads',
    exampleMessage:
      'Can you edit our raw conference footage into a punchy 2-minute highlight reel plus a few vertical clips for Instagram and LinkedIn? Add nice captions, upbeat music, and our logo animation. Let us get it out quickly.',
    commonVagueTerms: ['punchy', 'a few', 'nice captions', 'upbeat music', 'quickly', 'polished', 'cinematic'],
    questions: [
      {
        question: 'How many total videos, target durations, and aspect ratios are required?',
        priority: 'High',
        reason: 'Turns "a few vertical clips" into exact billable deliverables.',
      },
      {
        question: 'How much raw footage (hours/GB) will be supplied, and is it already logged or scripted?',
        priority: 'High',
        reason: 'Culling 10 hours of unlogged footage takes far longer than cutting a scripted hour.',
      },
      {
        question: 'Are captions burned-in, delivered as SRT files, or both?',
        priority: 'Medium',
        reason: 'Affects styling workload and platform accessibility workflows.',
      },
      {
        question: 'What music licensing budget or approved library should be used?',
        priority: 'Medium',
        reason: 'Prevents copyright takedowns on paid ads and social platforms.',
      },
      {
        question: 'How many timestamped revision rounds are included?',
        priority: 'High',
        reason: 'Prevents repeated recuts after picture lock.',
      },
      {
        question: 'Should project source files (Premiere/Resolve/After Effects) be handed off?',
        priority: 'Low',
        reason: 'Clarifies archival and future re-edit rights.',
      },
    ],
    checklist: [
      { label: 'Exact output count, length, resolution, and aspect ratios', category: 'Scope', whyItMatters: 'Defines every exported master file.' },
      { label: 'Raw footage volume, format, and delivery link confirmed', category: 'Assets', whyItMatters: 'Reveals proxy and culling effort upfront.' },
      { label: 'Caption style and SRT vs burned-in format specified', category: 'Post', whyItMatters: 'Prevents rework across social platforms.' },
      { label: 'Music, SFX, and stock footage licensing cleared', category: 'Rights', whyItMatters: 'Protects commercial distribution.' },
      { label: 'Brand intro/outro, lower thirds, and color grade defined', category: 'Visuals', whyItMatters: 'Sets motion graphics expectations.' },
      { label: 'Revision rounds and picture-lock deadline set', category: 'Process', whyItMatters: 'Keeps turnaround predictable.' },
    ],
  },
  'Content Writing': {
    id: 'Content Writing',
    label: 'Content Writing',
    tagline: 'Website copy, case studies, blog articles, email sequences, docs',
    exampleMessage:
      'We need engaging, SEO-friendly website copy and some launch emails for our B2B HR software. Keep the tone human and confident, not salesy. Should appeal to startup founders and HR leads and be ready before launch.',
    commonVagueTerms: ['engaging', 'SEO-friendly', 'some emails', 'human and confident', 'not salesy', 'before launch'],
    questions: [
      {
        question: 'How many individual pieces and target word counts per piece are included?',
        priority: 'High',
        reason: 'Quantifies effort accurately instead of "some launch emails".',
      },
      {
        question: 'What primary keywords, search intent, or SEO briefs must be targeted?',
        priority: 'High',
        reason: 'Makes "SEO-friendly" verifiable rather than subjective.',
      },
      {
        question: 'What SME interviews, product docs, or customer quotes will be provided?',
        priority: 'High',
        reason: 'Accurate B2B writing depends on source facts to avoid guesswork.',
      },
      {
        question: 'What brand voice examples ("sounds like this / never like this") exist?',
        priority: 'Medium',
        reason: 'Anchors subjective tones like "confident, not salesy".',
      },
      {
        question: 'How many revision rounds and who provides final factual/legal sign-off?',
        priority: 'Medium',
        reason: 'Prevents unresolvable edits from late stakeholders.',
      },
      {
        question: 'What delivery format is expected (Google Docs, Markdown, direct CMS entry)?',
        priority: 'Low',
        reason: 'Clarifies formatting and publishing responsibilities.',
      },
    ],
    checklist: [
      { label: 'Piece count, page/email breakdown, and word count range', category: 'Scope', whyItMatters: 'Eliminates open-ended drafting.' },
      { label: 'Target audience personas and primary call-to-action', category: 'Strategy', whyItMatters: 'Aligns messaging with conversion goals.' },
      { label: 'Target keywords and meta description scope agreed', category: 'SEO', whyItMatters: 'Clarifies research and optimization deliverables.' },
      { label: 'Voice guide and sample reference pieces linked', category: 'Tone', whyItMatters: 'Prevents style mismatches on draft 1.' },
      { label: 'Fact-checking sources and SME access scheduled', category: 'Accuracy', whyItMatters: 'Keeps product claims truthful.' },
      { label: 'Revision limit and final delivery format confirmed', category: 'Handoff', whyItMatters: 'Ensures smooth publishing.' },
    ],
  },
};
