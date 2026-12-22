import type { WebsiteTypeId } from './websiteTypes';

import bakeryMain from '../assets/images/style_bakery_site_1797842559238.jpg';
import bakeryMinimal from '../assets/images/bakery_minimal_menu_1797913675248.jpg';
import bakeryCake from '../assets/images/bakery_cake_studio_1797913674810.jpg';
import bakeryPastel from '../assets/images/bakery_pastel_patisserie_1797913676207.jpg';

import tailoringMain from '../assets/images/style_tailoring_site_1797842567163.jpg';
import tailoringBridal from '../assets/images/tailoring_bridal_atelier_1797913698986.jpg';
import tailoringSuits from '../assets/images/tailoring_bespoke_suits_1797913701726.jpg';
import tailoringQuick from '../assets/images/tailoring_quick_alterations_1797913700584.jpg';

import restaurantMain from '../assets/images/style_restaurant_site_1797842560120.jpg';
import restaurantBistro from '../assets/images/restaurant_bistro_cozy_1797913699925.jpg';
import restaurantDark from '../assets/images/restaurant_dark_dining_1797913698924.jpg';
import restaurantFast from '../assets/images/restaurant_fast_menu_1797913703276.jpg';

import shopMain from '../assets/images/style_shop_site_1797842559124.jpg';
import shopFashion from '../assets/images/shop_fashion_editorial_1797913729331.jpg';
import shopSkincare from '../assets/images/shop_skincare_mint_1797913731203.jpg';
import shopHome from '../assets/images/shop_home_decor_1797913733329.jpg';

import portfolioMain from '../assets/images/style_portfolio_site_1797842561208.jpg';
import portfolioPhoto from '../assets/images/portfolio_photo_grid_1797913732346.jpg';
import portfolioDark from '../assets/images/portfolio_studio_dark_1797913732437.jpg';
import portfolioCase from '../assets/images/portfolio_case_study_1797913732109.jpg';

import businessMain from '../assets/images/style_business_site_1797842561722.jpg';
import businessDental from '../assets/images/business_dental_calm_1797913753827.jpg';
import businessConsult from '../assets/images/business_consulting_navy_1797913755712.jpg';
import businessWellness from '../assets/images/business_wellness_mint_1797913756522.jpg';

import eduCourses from '../assets/images/edu_online_courses_1797913754773.jpg';
import eduMusic from '../assets/images/edu_music_school_1797913755947.jpg';
import eduTutor from '../assets/images/edu_tutoring_center_1797913818696.jpg';
import eduLang from '../assets/images/edu_language_app_1797913817687.jpg';

export interface BriefStyleCard {
  id: string;
  presetRef: string;
  label: string;
  mood: string;
  desc: string;
  image: string;
}

export interface BriefLayoutCard {
  id: string;
  label: string;
  desc: string;
}

export interface BriefFeatureCard {
  id: string;
  label: string;
  desc: string;
  recommendedFor: WebsiteTypeId[];
  accentBg: string;
  accentText: string;
}

export const BRIEF_STYLES_BY_DOMAIN: Record<WebsiteTypeId, BriefStyleCard[]> = {
  bakery: [
    { id: 'bakery-warm', presetRef: 'preset:bakery', label: 'Warm Hearth Bakery', mood: 'Warm & inviting', desc: 'Big welcoming cake banner with easy order buttons.', image: bakeryMain },
    { id: 'bakery-menu', presetRef: 'preset:bakery', label: 'Clean Menu Board', mood: 'Bright & simple', desc: 'Fast category grid for breads, cakes, and prices.', image: bakeryMinimal },
    { id: 'bakery-cake', presetRef: 'preset:bakery', label: 'Custom Cake Studio', mood: 'Elegant & sweet', desc: 'Celebration cakes upfront with quote requests.', image: bakeryCake },
    { id: 'bakery-pastel', presetRef: 'preset:bakery', label: 'Pastel Patisserie', mood: 'Soft & boutique', desc: 'Delicate pastel look for macarons and gifting.', image: bakeryPastel },
  ],
  tailoring: [
    { id: 'tailor-classic', presetRef: 'preset:tailoring', label: 'Classic Atelier', mood: 'Neat & timeless', desc: 'Calm craft showcase with fitting invitations.', image: tailoringMain },
    { id: 'tailor-bridal', presetRef: 'preset:tailoring', label: 'Bridal Couture', mood: 'Graceful & bespoke', desc: 'Full gallery for bridal wear and embroidery.', image: tailoringBridal },
    { id: 'tailor-suits', presetRef: 'preset:tailoring', label: 'Bespoke Menswear', mood: 'Sharp & refined', desc: 'Confident suit showcase with booking call-to-action.', image: tailoringSuits },
    { id: 'tailor-quick', presetRef: 'preset:tailoring', label: 'Quick Alterations', mood: 'Clear & practical', desc: 'Simple pricing table and fast repair booking.', image: tailoringQuick },
  ],
  restaurant: [
    { id: 'rest-cozy', presetRef: 'preset:restaurant', label: 'Neighborhood Table', mood: 'Bold & cozy', desc: 'Appetizing dish hero with table booking at top.', image: restaurantMain },
    { id: 'rest-bistro', presetRef: 'preset:restaurant', label: 'Brunch & Bistro', mood: 'Bright & friendly', desc: 'Lively photos paired with featured menu items.', image: restaurantBistro },
    { id: 'rest-evening', presetRef: 'preset:restaurant', label: 'Fine Dining Evening', mood: 'Upscale & moody', desc: 'Dark atmospheric look for evening reservations.', image: restaurantDark },
    { id: 'rest-fast', presetRef: 'preset:restaurant', label: 'Quick Order Menu', mood: 'Fast & direct', desc: 'Card-based menu built for instant phone orders.', image: restaurantFast },
  ],
  ecommerce: [
    { id: 'shop-bright', presetRef: 'preset:ecommerce', label: 'Bright Modern Store', mood: 'Clean & bright', desc: 'Neat product cards with simple filters and cart.', image: shopMain },
    { id: 'shop-fashion', presetRef: 'preset:ecommerce', label: 'Fashion Lookbook', mood: 'Stylish & bold', desc: 'Editorial banners introducing featured drops.', image: shopFashion },
    { id: 'shop-skincare', presetRef: 'preset:ecommerce', label: 'Wellness & Skincare', mood: 'Pure & calming', desc: 'Soft mint storefront for gentle product lines.', image: shopSkincare },
    { id: 'shop-home', presetRef: 'preset:ecommerce', label: 'Home Decor Shop', mood: 'Warm & refined', desc: 'Curated room visuals and minimalist browsing.', image: shopHome },
  ],
  portfolio: [
    { id: 'port-fresh', presetRef: 'preset:portfolio', label: 'Fresh Creative Grid', mood: 'Fresh & creative', desc: 'Personal intro leading straight into best work.', image: portfolioMain },
    { id: 'port-photo', presetRef: 'preset:portfolio', label: 'Photography Gallery', mood: 'Airy & visual', desc: 'Large photo frames letting imagery stand out.', image: portfolioPhoto },
    { id: 'port-dark', presetRef: 'preset:portfolio', label: 'Dark Digital Studio', mood: 'Bold & modern', desc: 'High-contrast canvas for branding and motion.', image: portfolioDark },
    { id: 'port-case', presetRef: 'preset:portfolio', label: 'Case Study Journal', mood: 'Clear & structured', desc: 'Explains problem, craft process, and outcomes.', image: portfolioCase },
  ],
  business: [
    { id: 'biz-calm', presetRef: 'preset:business', label: 'Calm Clinic & Care', mood: 'Calm & trusted', desc: 'Welcoming layout with clear appointment CTA.', image: businessMain },
    { id: 'biz-dental', presetRef: 'preset:business', label: 'Family Care Desk', mood: 'Bright & gentle', desc: 'Reassuring blue tones with team & visit details.', image: businessDental },
    { id: 'biz-consult', presetRef: 'preset:business', label: 'Consulting Advisory', mood: 'Crisp & executive', desc: 'Focused services, proof points, and call booking.', image: businessConsult },
    { id: 'biz-wellness', presetRef: 'preset:business', label: 'Wellness Studio', mood: 'Serene & soft', desc: 'Peaceful mint layout with simple session options.', image: businessWellness },
  ],
  educational: [
    { id: 'edu-hub', presetRef: 'preset:business', label: 'Online Course Hub', mood: 'Smart & organized', desc: 'Clear course cards, syllabus, and enrollment.', image: eduCourses },
    { id: 'edu-music', presetRef: 'preset:portfolio', label: 'Music & Arts School', mood: 'Warm & creative', desc: 'Inviting showcase for lessons and trial bookings.', image: eduMusic },
    { id: 'edu-tutor', presetRef: 'preset:business', label: 'Tutoring Center', mood: 'Friendly & clear', desc: 'Subject cards with Book Free Trial buttons.', image: eduTutor },
    { id: 'edu-lang', presetRef: 'preset:portfolio', label: 'Language Academy', mood: 'Fresh & global', desc: 'Level-by-level learning tracks with clean progress.', image: eduLang },
  ],
  custom: [
    { id: 'custom-warm', presetRef: 'preset:bakery', label: 'Warm Storytelling', mood: 'Warm & inviting', desc: 'Welcoming hero with friendly, easy actions.', image: bakeryMain },
    { id: 'custom-grid', presetRef: 'preset:ecommerce', label: 'Clean Card Grid', mood: 'Bright & clear', desc: 'Organized visual cards for services or products.', image: shopMain },
    { id: 'custom-creative', presetRef: 'preset:portfolio', label: 'Visual Showcase', mood: 'Fresh & bold', desc: 'Large imagery paired with simple inquiry form.', image: portfolioMain },
    { id: 'custom-service', presetRef: 'preset:business', label: 'Trusted Service Hub', mood: 'Calm & trusted', desc: 'Clear offering breakdown and appointment CTA.', image: businessMain },
  ],
};

export const BRIEF_LAYOUT_OPTIONS: BriefLayoutCard[] = [
  { id: 'Split hero layout', label: 'Split Hero', desc: 'Headline & button left, photo right.' },
  { id: 'Centered hero layout', label: 'Centered Hero', desc: 'Big title centered above showcase visual.' },
  { id: 'Product grid layout', label: 'Card / Product Grid', desc: 'Neat rows for quick browsing.' },
  { id: 'Full-width image layout', label: 'Full-Width Image', desc: 'Edge-to-edge hero photo banner.' },
  { id: 'Minimal editorial layout', label: 'Minimal Editorial', desc: 'Calm whitespace & clean story.' },
  { id: 'Sidebar navigation layout', label: 'Sidebar Navigation', desc: 'Fixed side menu with organized sections.' },
];

export const BRIEF_FEATURE_OPTIONS: BriefFeatureCard[] = [
  { id: 'online-ordering', label: 'Online ordering', desc: 'Browse items, add to bag, and place orders.', recommendedFor: ['bakery', 'restaurant', 'ecommerce'], accentBg: 'bg-[#FFE0D6]', accentText: 'text-[#8F3520]' },
  { id: 'online-payments', label: 'Online payments', desc: 'Cards, UPI, wallets, or deposit payments.', recommendedFor: ['bakery', 'ecommerce', 'tailoring', 'educational'], accentBg: 'bg-[#DDF4E7]', accentText: 'text-[#165A38]' },
  { id: 'appointment-booking', label: 'Appointment booking', desc: 'Let visitors pick a fitting, table, or visit slot.', recommendedFor: ['tailoring', 'restaurant', 'business', 'educational'], accentBg: 'bg-[#E9DFFF]', accentText: 'text-[#4B2E8A]' },
  { id: 'photo-gallery', label: 'Photo & product gallery', desc: 'Showcase dishes, outfits, rooms, or past work.', recommendedFor: ['bakery', 'tailoring', 'restaurant', 'ecommerce', 'portfolio', 'custom'], accentBg: 'bg-[#D9F0FF]', accentText: 'text-[#124F7A]' },
  { id: 'customer-reviews', label: 'Customer reviews', desc: 'Build trust with ratings and client quotes.', recommendedFor: ['bakery', 'tailoring', 'restaurant', 'ecommerce', 'business', 'educational'], accentBg: 'bg-[#FFE0D6]', accentText: 'text-[#8F3520]' },
  { id: 'contact-form', label: 'Contact & quote form', desc: 'Collect inquiries or custom requests cleanly.', recommendedFor: ['bakery', 'tailoring', 'portfolio', 'business', 'custom'], accentBg: 'bg-[#D9F0FF]', accentText: 'text-[#124F7A]' },
  { id: 'whatsapp-chat', label: 'WhatsApp quick button', desc: 'One-tap chat link for mobile visitors.', recommendedFor: ['bakery', 'tailoring', 'restaurant', 'business', 'custom'], accentBg: 'bg-[#DDF4E7]', accentText: 'text-[#165A38]' },
  { id: 'map-hours', label: 'Map & opening hours', desc: 'Directions, parking info, and daily schedule.', recommendedFor: ['bakery', 'tailoring', 'restaurant', 'business', 'educational'], accentBg: 'bg-[#E9DFFF]', accentText: 'text-[#4B2E8A]' },
  { id: 'offers-coupons', label: 'Offers & discounts', desc: 'Highlight combos, coupons, or seasonal deals.', recommendedFor: ['bakery', 'ecommerce', 'restaurant'], accentBg: 'bg-[#FFE0D6]', accentText: 'text-[#8F3520]' },
  { id: 'faq-section', label: 'FAQ section', desc: 'Quick answers about pricing, shipping, or care.', recommendedFor: ['tailoring', 'ecommerce', 'business', 'educational', 'custom'], accentBg: 'bg-[#D9F0FF]', accentText: 'text-[#124F7A]' },
];

export function getDomainThumbnail(typeId: WebsiteTypeId): string {
  return BRIEF_STYLES_BY_DOMAIN[typeId]?.[0]?.image || bakeryMain;
}
