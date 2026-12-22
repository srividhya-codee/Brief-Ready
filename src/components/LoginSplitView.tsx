import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  CakeSlice,
  Camera,
  CheckCircle2,
  FolderPlus,
  Laptop,
  Link2,
  Lock,
  Maximize2,
  Scissors,
  ShoppingBag,
  Sparkles,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import bakeryPreview from '../assets/images/style_bakery_site_1797842559238.jpg';
import tailoringPreview from '../assets/images/style_tailoring_site_1797842567163.jpg';
import restaurantPreview from '../assets/images/style_restaurant_site_1797842560120.jpg';
import shopPreview from '../assets/images/style_shop_site_1797842559124.jpg';
import portfolioPreview from '../assets/images/style_portfolio_site_1797842561208.jpg';
import businessPreview from '../assets/images/style_business_site_1797842561722.jpg';
import type { WebsiteTypeId } from '../config/websiteTypes';

interface StyleExample {
  id: string;
  label: string;
  hint: string;
  image: string;
  mood: string;
  icon: typeof CakeSlice;
  cardBorder: string;
  iconBg: string;
  iconColor: string;
  moodBg: string;
  moodText: string;
  barGradient: string;
}

const STYLE_EXAMPLES: StyleExample[] = [
  {
    id: 'bakery',
    label: 'Bakery',
    hint: 'Cakes, menu & orders',
    image: bakeryPreview,
    mood: 'Warm & sweet',
    icon: CakeSlice,
    cardBorder: 'border-orange-200/80 hover:border-orange-400',
    iconBg: 'bg-gradient-to-br from-orange-100 to-amber-100',
    iconColor: 'text-orange-600',
    moodBg: 'bg-orange-50',
    moodText: 'text-orange-700',
    barGradient: 'from-orange-400 via-amber-400 to-rose-400',
  },
  {
    id: 'tailoring',
    label: 'Tailoring',
    hint: 'Services & fittings',
    image: tailoringPreview,
    mood: 'Classic & neat',
    icon: Scissors,
    cardBorder: 'border-violet-200/80 hover:border-violet-400',
    iconBg: 'bg-gradient-to-br from-violet-100 to-purple-100',
    iconColor: 'text-violet-600',
    moodBg: 'bg-violet-50',
    moodText: 'text-violet-700',
    barGradient: 'from-violet-500 via-purple-400 to-fuchsia-400',
  },
  {
    id: 'restaurant',
    label: 'Restaurant',
    hint: 'Food menu & tables',
    image: restaurantPreview,
    mood: 'Bold & cozy',
    icon: UtensilsCrossed,
    cardBorder: 'border-rose-200/80 hover:border-rose-400',
    iconBg: 'bg-gradient-to-br from-rose-100 to-pink-100',
    iconColor: 'text-rose-600',
    moodBg: 'bg-rose-50',
    moodText: 'text-rose-700',
    barGradient: 'from-rose-400 via-pink-400 to-orange-400',
  },
  {
    id: 'shop',
    label: 'Online Shopping',
    hint: 'Products & prices',
    image: shopPreview,
    mood: 'Clean & bright',
    icon: ShoppingBag,
    cardBorder: 'border-emerald-200/80 hover:border-emerald-400',
    iconBg: 'bg-gradient-to-br from-emerald-100 to-teal-100',
    iconColor: 'text-emerald-600',
    moodBg: 'bg-emerald-50',
    moodText: 'text-emerald-700',
    barGradient: 'from-emerald-400 via-teal-400 to-cyan-400',
  },
  {
    id: 'portfolio',
    label: 'Portfolio',
    hint: 'Photos & past work',
    image: portfolioPreview,
    mood: 'Fresh & creative',
    icon: Camera,
    cardBorder: 'border-sky-200/80 hover:border-sky-400',
    iconBg: 'bg-gradient-to-br from-sky-100 to-cyan-100',
    iconColor: 'text-sky-600',
    moodBg: 'bg-sky-50',
    moodText: 'text-sky-700',
    barGradient: 'from-sky-400 via-cyan-400 to-indigo-400',
  },
  {
    id: 'business',
    label: 'Business & Clinic',
    hint: 'Services & booking',
    image: businessPreview,
    mood: 'Calm & trusted',
    icon: Building2,
    cardBorder: 'border-indigo-200/80 hover:border-indigo-400',
    iconBg: 'bg-gradient-to-br from-indigo-100 to-blue-100',
    iconColor: 'text-indigo-600',
    moodBg: 'bg-indigo-50',
    moodText: 'text-indigo-700',
    barGradient: 'from-indigo-400 via-blue-400 to-teal-400',
  },
];

interface LoginSplitViewProps {
  onSignIn: () => void;
  onStartBrief: (initialType?: WebsiteTypeId) => void;
  onExploreWorkspace: () => void;
  hasSavedDraft?: boolean;
  signingIn: boolean;
  error: string | null;
  hasPendingInvite: boolean;
}

function GoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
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

export function LoginSplitView({
  onSignIn,
  onStartBrief,
  onExploreWorkspace,
  hasSavedDraft = false,
  signingIn,
  error,
  hasPendingInvite,
}: LoginSplitViewProps) {
  const [selectedExample, setSelectedExample] = useState<StyleExample | null>(null);

  useEffect(() => {
    if (!selectedExample) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedExample(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedExample]);

  return (
    <div className="min-h-screen bg-pastel-mesh flex flex-col relative overflow-x-clip">
      {/* Decorative soft ambient orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#E9DFFF]/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-28 -right-24 w-96 h-96 rounded-full bg-[#FFE0D6]/65 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[620px] left-1/3 w-96 h-96 rounded-full bg-[#D9F0FF]/60 blur-3xl"
      />

      {/* Sticky glass top bar */}
      <header className="sticky top-0 z-20 bg-white/75 backdrop-blur-md border-b border-violet-100/90">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl logo-gradient text-white flex items-center justify-center font-display font-bold text-base">
              B
            </div>
            <div>
              <span className="font-display font-bold text-xl text-[#1D1B2A] tracking-tight block leading-none">
                BriefReady
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-violet-600">
                Client &amp; Freelancer
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="btn-gradient-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <GoogleIcon className="w-4 h-4" />
            <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 relative z-10">
        {/* Vibrant, simple hero section */}
        <section className="max-w-4xl mx-auto px-5 pt-10 pb-12 sm:pt-16 sm:pb-14 text-center">
          {hasPendingInvite && (
            <div className="mb-6 max-w-md mx-auto border border-orange-200 bg-gradient-to-r from-orange-50 via-rose-50 to-amber-50 rounded-2xl px-4 py-3 flex items-center justify-center gap-2.5 text-sm font-medium text-orange-900 shadow-sm">
              <Lock className="w-4 h-4 text-orange-500 shrink-0" />
              <span>You have a project invite. Sign in to open it.</span>
            </div>
          )}

          {/* Client <-> Freelancer visual bridge */}
          <div className="inline-flex items-center justify-center gap-4 sm:gap-6 card-saas border border-white rounded-3xl px-6 py-4 sm:px-8 sm:py-5 mb-7 animate-float-slow">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 flex items-center justify-center shadow-inner">
                <Store className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className="block text-sm font-bold text-[#1D1B2A] leading-tight">Client</span>
                <span className="block text-[11px] text-emerald-700 font-medium">Needs website</span>
              </div>
            </div>

            <div className="w-9 h-9 rounded-full bg-gradient-to-r from-violet-100 to-pink-100 text-violet-600 flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-700 flex items-center justify-center shadow-inner">
                <Laptop className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className="block text-sm font-bold text-[#1D1B2A] leading-tight">
                  Freelancer
                </span>
                <span className="block text-[11px] text-violet-700 font-medium">
                  Builds website
                </span>
              </div>
            </div>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#1D1B2A] leading-[1.08]">
            See your website ideas.{' '}
            <span className="text-gradient-brand block sm:inline">Agree before building.</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#55526B] max-w-2xl mx-auto leading-relaxed">
            A colourful, simple workspace that connects a{' '}
            <span className="font-semibold text-emerald-700">Client</span> who wants a website with
            a <span className="font-semibold text-violet-700">Freelancer</span> who builds it.
          </p>

          <div className="mt-9 max-w-3xl mx-auto grid sm:grid-cols-2 gap-5 text-left">
            {/* CLIENT entry card */}
            <div className="card-saas card-saas-hover rounded-3xl p-6 border-2 border-[#B2E3C7] bg-gradient-to-br from-white to-[#DDF4E7]/45 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#DDF4E7] text-[#165A38] flex items-center justify-center shadow-inner">
                    <Store className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#165A38] bg-[#DDF4E7] px-2.5 py-1 rounded-full">
                    Client
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#1D1B2A]">Start My Brief</h2>
                <p className="mt-1.5 text-sm text-[#55526B] leading-relaxed">
                  Turn your idea into a clear visual project brief.
                </p>
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onStartBrief()}
                  className="btn-gradient-mint w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-white text-sm font-semibold cursor-pointer"
                >
                  {hasSavedDraft ? 'Resume My Brief' : 'Start My Brief'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-[#165A38] text-center font-medium">
                  No invite code or sign-in needed to start
                </p>
              </div>
            </div>

            {/* FREELANCER entry card */}
            <div className="card-saas card-saas-hover rounded-3xl p-6 border-2 border-[#CFC0F8] bg-gradient-to-br from-white to-[#E9DFFF]/45 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#E9DFFF] text-[#4B2E8A] flex items-center justify-center shadow-inner">
                    <Laptop className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B2E8A] bg-[#E9DFFF] px-2.5 py-1 rounded-full">
                    Freelancer
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#1D1B2A]">
                  Explore Workspace
                </h2>
                <p className="mt-1.5 text-sm text-[#55526B] leading-relaxed">
                  Create a project brief or join an existing client project.
                </p>
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onExploreWorkspace}
                  disabled={signingIn}
                  className="btn-gradient-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <GoogleIcon className="w-4 h-4" />
                  {signingIn ? 'Signing in...' : 'Explore Workspace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-[#4B2E8A] text-center font-medium">
                  Sign in with Google to open your studio
                </p>
              </div>
            </div>
          </div>

          <p className="mt-5 text-xs sm:text-sm text-[#55526B] flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            Private and safe. Save your brief when you&apos;re ready and share by invite code.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 max-w-md mx-auto w-full text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-left shadow-sm"
            >
              {error}
            </div>
          )}
        </section>

        {/* Colourful Business Category Preview Gallery */}
        <section className="max-w-6xl mx-auto px-5 pb-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-violet-700 bg-violet-100/80 px-3 py-1 rounded-full mb-2.5">
                <Sparkles className="w-3.5 h-3.5" />
                Style Inspiration
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A]">
                Example website styles
              </h2>
              <p className="text-sm text-[#55526B] mt-1">
                Explore business categories right away — tap any picture to view it bigger.
              </p>
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-[#55526B] bg-white/80 border border-slate-200/80 px-3 py-1.5 rounded-full self-start sm:self-auto">
              Sample previews only
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {STYLE_EXAMPLES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedExample(item)}
                  className={`group card-saas card-saas-hover border rounded-2xl overflow-hidden text-left cursor-pointer flex flex-col ${item.cardBorder}`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${item.barGradient}`} />
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-100">
                    <img
                      src={item.image}
                      alt={`${item.label} website style example`}
                      className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1D1B2A]/25 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm text-[#1D1B2A] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-md">
                      <Maximize2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-[#1D1B2A] group-hover:text-violet-700 transition-colors truncate">
                          {item.label}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#55526B] truncate">{item.hint}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${item.moodBg} ${item.moodText}`}
                    >
                      {item.mood}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Colourful 3-step picture guide */}
        <section className="max-w-5xl mx-auto px-5 pb-20">
          <div className="card-saas border border-white rounded-3xl p-7 sm:p-10">
            <div className="text-center mb-8">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-pink-600">
                Simple Process
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D1B2A] mt-1">
                How it works in 3 easy steps
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-3">
              <div className="w-full sm:flex-1 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 px-5 py-6 flex flex-col items-center text-center">
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center mb-3.5 shadow-md">
                  <FolderPlus className="w-6 h-6" />
                </div>
                <div className="text-xs font-mono font-semibold text-emerald-700 mb-1">Step 1</div>
                <div className="font-display text-lg font-bold text-[#1D1B2A]">Build your brief</div>
                <div className="text-sm text-[#55526B] mt-1">Pick styles &amp; features</div>
              </div>

              <div className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center shrink-0">
                <ArrowRight className="hidden sm:block w-4 h-4" />
                <ArrowDown className="sm:hidden w-4 h-4" />
              </div>

              <div className="w-full sm:flex-1 rounded-2xl bg-gradient-to-br from-orange-50 via-rose-50 to-pink-50 border border-orange-200/80 px-5 py-6 flex flex-col items-center text-center">
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-white flex items-center justify-center mb-3.5 shadow-md">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="text-xs font-mono font-semibold text-orange-700 mb-1">Step 2</div>
                <div className="font-display text-lg font-bold text-[#1D1B2A]">Save privately</div>
                <div className="text-sm text-[#55526B] mt-1">Sign in to keep it safe</div>
              </div>

              <div className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center shrink-0">
                <ArrowRight className="hidden sm:block w-4 h-4" />
                <ArrowDown className="sm:hidden w-4 h-4" />
              </div>

              <div className="w-full sm:flex-1 rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 border border-violet-200/80 px-5 py-6 flex flex-col items-center text-center">
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white flex items-center justify-center mb-3.5 shadow-md">
                  <Link2 className="w-6 h-6" />
                </div>
                <div className="text-xs font-mono font-semibold text-violet-700 mb-1">Step 3</div>
                <div className="font-display text-lg font-bold text-[#1D1B2A]">Share a code</div>
                <div className="text-sm text-[#55526B] mt-1">Invite &amp; approve together</div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Enlarged image lightbox */}
      {selectedExample && (
        <div
          className="fixed inset-0 z-50 bg-[#1D1B2A]/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedExample.label} style preview`}
          onClick={() => setSelectedExample(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-3xl overflow-hidden border border-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`h-1.5 w-full bg-gradient-to-r ${selectedExample.barGradient}`} />
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl ${selectedExample.iconBg} ${selectedExample.iconColor} flex items-center justify-center`}
                >
                  <selectedExample.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#1D1B2A]">
                    {selectedExample.label} style idea
                  </h3>
                  <p className="text-xs text-[#55526B]">
                    {selectedExample.hint} &middot; Sample preview only, not a final design
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExample(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl text-[#55526B] hover:bg-slate-100 hover:text-[#1D1B2A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-100 max-h-[66vh] overflow-auto">
              <img
                src={selectedExample.image}
                alt={`${selectedExample.label} website preview`}
                className="w-full h-auto block"
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-gradient-to-r from-violet-50/60 via-white to-pink-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-sm text-[#55526B]">
                Like this look? Start your visual project brief right away.
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExample(null);
                    onSignIn();
                  }}
                  disabled={signingIn}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#55526B] hover:text-[#1D1B2A] text-sm font-semibold cursor-pointer"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const mapped: WebsiteTypeId =
                      selectedExample.id === 'shop'
                        ? 'ecommerce'
                        : (selectedExample.id as WebsiteTypeId);
                    setSelectedExample(null);
                    onStartBrief(mapped);
                  }}
                  className="btn-gradient-mint inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer"
                >
                  Start a brief like this
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
