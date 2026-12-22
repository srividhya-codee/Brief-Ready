import bakeryPreview from '../assets/images/style_bakery_site_1797842559238.jpg';
import tailoringPreview from '../assets/images/style_tailoring_site_1797842567163.jpg';
import restaurantPreview from '../assets/images/style_restaurant_site_1797842560120.jpg';
import shopPreview from '../assets/images/style_shop_site_1797842559124.jpg';
import portfolioPreview from '../assets/images/style_portfolio_site_1797842561208.jpg';
import businessPreview from '../assets/images/style_business_site_1797842561722.jpg';

export interface DesignPresetItem {
  id: string;
  label: string;
  category: string;
  hint: string;
  mood: string;
  image: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}

export const DESIGN_PRESETS: DesignPresetItem[] = [
  {
    id: 'preset:bakery',
    label: 'Bakery',
    category: 'bakery',
    hint: 'Cakes, menu & orders',
    mood: 'Warm & inviting',
    image: bakeryPreview,
    accentBg: 'bg-[#FFE0D6]',
    accentBorder: 'border-[#F7B9A6]',
    accentText: 'text-[#8F3520]',
  },
  {
    id: 'preset:tailoring',
    label: 'Tailoring',
    category: 'tailoring',
    hint: 'Services & fittings',
    mood: 'Classic & neat',
    image: tailoringPreview,
    accentBg: 'bg-[#E9DFFF]',
    accentBorder: 'border-[#CFC0F8]',
    accentText: 'text-[#4B2E8A]',
  },
  {
    id: 'preset:restaurant',
    label: 'Restaurant',
    category: 'restaurant',
    hint: 'Food menu & tables',
    mood: 'Bold & cozy',
    image: restaurantPreview,
    accentBg: 'bg-[#FFE0D6]',
    accentBorder: 'border-[#F7B9A6]',
    accentText: 'text-[#8F3520]',
  },
  {
    id: 'preset:ecommerce',
    label: 'Online Shopping',
    category: 'ecommerce',
    hint: 'Products & prices',
    mood: 'Clean & bright',
    image: shopPreview,
    accentBg: 'bg-[#DDF4E7]',
    accentBorder: 'border-[#B2E3C7]',
    accentText: 'text-[#165A38]',
  },
  {
    id: 'preset:portfolio',
    label: 'Portfolio',
    category: 'portfolio',
    hint: 'Photos & past work',
    mood: 'Fresh & creative',
    image: portfolioPreview,
    accentBg: 'bg-[#D9F0FF]',
    accentBorder: 'border-[#A7DCFF]',
    accentText: 'text-[#124F7A]',
  },
  {
    id: 'preset:business',
    label: 'Business & Clinic',
    category: 'business',
    hint: 'Services & booking',
    mood: 'Calm & trusted',
    image: businessPreview,
    accentBg: 'bg-[#D9F0FF]',
    accentBorder: 'border-[#A7DCFF]',
    accentText: 'text-[#124F7A]',
  },
];

export function resolveDesignImage(imageSource: string): string {
  if (!imageSource) return bakeryPreview;
  if (imageSource.startsWith('data:image/')) return imageSource;
  const preset = DESIGN_PRESETS.find((p) => p.id === imageSource);
  return preset ? preset.image : bakeryPreview;
}
