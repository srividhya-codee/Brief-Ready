import { WEBSITE_TYPES, type WebsiteTypeId } from './websiteTypes';

export type CoreCategoryId = 'bakery' | 'tailoring' | 'ecommerce' | 'custom';

export type RequirementFieldKind = 'text' | 'textarea' | 'select' | 'images';

export interface RequirementFieldConfig {
  id: string;
  label: string;
  kind: RequirementFieldKind;
  placeholder: string;
  helper?: string;
  required?: boolean;
  options?: string[];
  maxLength?: number;
}

export interface CategoryFormConfig {
  id: WebsiteTypeId;
  label: string;
  shortLabel: string;
  tagline: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  fields: RequirementFieldConfig[];
}

export const CORE_PROJECT_CATEGORIES: Array<{
  id: CoreCategoryId;
  label: string;
  shortDesc: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
}> = [
  {
    id: 'bakery',
    label: 'Bakery',
    shortDesc: 'Menu, cakes, product photos, pricing & pickup/delivery.',
    accentBg: 'bg-[#FFE0D6]',
    accentBorder: 'border-[#F7B9A6]',
    accentText: 'text-[#8F3520]',
  },
  {
    id: 'tailoring',
    label: 'Tailoring',
    shortDesc: 'Services, clothing categories, fittings & measurements.',
    accentBg: 'bg-[#E9DFFF]',
    accentBorder: 'border-[#CFC0F8]',
    accentText: 'text-[#4B2E8A]',
  },
  {
    id: 'ecommerce',
    label: 'Shopping / E-commerce',
    shortDesc: 'Product catalog, cart, checkout, payments & shipping.',
    accentBg: 'bg-[#DDF4E7]',
    accentBorder: 'border-[#B2E3C7]',
    accentText: 'text-[#165A38]',
  },
  {
    id: 'custom',
    label: 'Custom Website',
    shortDesc: 'Tailored purpose, pages, features & visual preferences.',
    accentBg: 'bg-[#D9F0FF]',
    accentBorder: 'border-[#A7DCFF]',
    accentText: 'text-[#124F7A]',
  },
];

export const CATEGORY_REQUIREMENT_FIELDS: Record<CoreCategoryId, RequirementFieldConfig[]> = {
  bakery: [
    {
      id: 'bakery_name',
      label: 'Bakery name',
      kind: 'text',
      required: true,
      maxLength: 200,
      placeholder: 'e.g., Sunrise Artisan Bakery',
      helper: 'The exact name to display on your website header and browser title.',
    },
    {
      id: 'products_menu',
      label: 'Products and menu',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'List your main items: birthday cakes, sourdough bread, cupcakes, pastries, eggless or gluten-free options...',
      helper: 'Include categories or signature bestsellers you want highlighted first.',
    },
    {
      id: 'product_images',
      label: 'Product images',
      kind: 'images',
      placeholder: 'Upload sample cake, bread, or pastry photos (compressed automatically).',
      helper: 'Photos uploaded here are saved directly in the shared project for your freelancer.',
    },
    {
      id: 'pricing',
      label: 'Pricing details',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'e.g., Half-kg cakes from ₹450, pastries ₹60–₹120, custom cakes quoted by design & servings.',
      helper: 'Share fixed prices, starting-from ranges, or whether prices should be hidden until inquiry.',
    },
    {
      id: 'delivery_pickup',
      label: 'Delivery or pickup options',
      kind: 'select',
      required: true,
      placeholder: 'Select fulfillment method',
      options: [
        'Store pickup only',
        'Local delivery only',
        'Both local delivery and store pickup',
        'Pre-order slots (delivery & pickup)',
        'Not decided yet',
      ],
      helper: 'Let your freelancer know about delivery areas, minimum order amounts, or pickup timings.',
    },
    {
      id: 'contact_info',
      label: 'Contact information',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'Phone / WhatsApp number, email, shop address, opening hours, Instagram link...',
    },
    {
      id: 'preferred_design',
      label: 'Preferred website design',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'e.g., Warm cream & soft peach tones, big cake photos, simple menu board, easy WhatsApp order button.',
    },
    {
      id: 'additional_requirements',
      label: 'Additional requirements',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Allergen tags, custom cake order form, festival offers, online payment notes, or launch deadline...',
    },
  ],
  tailoring: [
    {
      id: 'services_offered',
      label: 'Services offered',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Custom stitching, bridal blouse & lehenga work, suit tailoring, quick alterations, embroidery...',
    },
    {
      id: 'clothing_categories',
      label: 'Clothing categories',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Women’s ethnic wear, bridal couture, men’s suits & shirts, kids’ wear, uniform tailoring...',
    },
    {
      id: 'pricing',
      label: 'Pricing details',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'e.g., Alterations from ₹150, blouse stitching ₹700+, bridal outfits quoted after consultation.',
      helper: 'Indicate fixed prices, starting-from ranges, or quote-on-request.',
    },
    {
      id: 'appointment_booking',
      label: 'Appointment booking',
      kind: 'select',
      required: true,
      placeholder: 'How should clients book fittings?',
      options: [
        'Online time-slot booking calendar',
        'WhatsApp or phone call booking',
        'Simple booking request form',
        'Walk-in hours only (no booking)',
      ],
    },
    {
      id: 'measurements_customization',
      label: 'Measurements and customization requirements',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'e.g., Should customers enter measurements online, download a sizing guide, upload reference dress photos, or visit in person?',
    },
    {
      id: 'product_images',
      label: 'Portfolio or fabric reference photos',
      kind: 'images',
      placeholder: 'Upload sample outfit photos, embroidery work, or fabric inspiration.',
      helper: 'Optional photos saved directly for your freelancer to view.',
    },
    {
      id: 'contact_info',
      label: 'Contact information & shop hours',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Phone / WhatsApp, shop address, fitting hours, Instagram page...',
    },
    {
      id: 'additional_requirements',
      label: 'Preferred design & additional requirements',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Style mood, colour preference, before/after gallery, delivery turnaround notes, or deadline...',
    },
  ],
  ecommerce: [
    {
      id: 'product_categories',
      label: 'Product categories',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Skincare, Accessories, Home Decor, Apparel — list main categories & estimated product count.',
    },
    {
      id: 'product_details',
      label: 'Product details & variants',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Sizes, colours, weight, SKU codes, stock tracking, product descriptions, size charts...',
    },
    {
      id: 'pricing',
      label: 'Pricing, discounts & tax',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'e.g., Currency, GST/tax included or added at checkout, coupon codes, sale/bundle pricing...',
    },
    {
      id: 'cart_checkout',
      label: 'Cart and checkout flow',
      kind: 'select',
      required: true,
      placeholder: 'Select preferred checkout flow',
      options: [
        'Guest checkout + optional account',
        'Customer login required to checkout',
        'Quick buy-now / WhatsApp order checkout',
        'Full cart, coupons & order tracking',
      ],
    },
    {
      id: 'payment_preferences',
      label: 'Payment preferences',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., UPI, credit/debit cards, Razorpay/Stripe, wallets, Cash on Delivery (COD)...',
    },
    {
      id: 'delivery_options',
      label: 'Delivery & shipping options',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Flat shipping fee, free shipping over ₹999, local pickup, pan-India / international courier, return policy...',
    },
    {
      id: 'product_images',
      label: 'Sample product images',
      kind: 'images',
      placeholder: 'Upload sample product or banner images for layout inspiration.',
      helper: 'Optional photos saved directly to this project.',
    },
    {
      id: 'additional_requirements',
      label: 'Contact, design & additional requirements',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Preferred store style, reviews, wishlist, email/SMS order alerts, support contact, or launch date...',
    },
  ],
  custom: [
    {
      id: 'website_purpose',
      label: 'Website purpose',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'Explain what your website should accomplish and who your main audience is.',
    },
    {
      id: 'required_pages',
      label: 'Required pages',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Home, About, Services, Gallery / Portfolio, Pricing, FAQ, Contact...',
    },
    {
      id: 'features',
      label: 'Features needed',
      kind: 'textarea',
      required: true,
      maxLength: 1000,
      placeholder: 'e.g., Inquiry form, booking calendar, WhatsApp button, customer reviews, blog, newsletter, admin panel...',
    },
    {
      id: 'design_preferences',
      label: 'Design preferences',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Share colours, fonts, mood (modern, calm, bold, minimal), or websites you admire.',
    },
    {
      id: 'product_images',
      label: 'Reference or brand images',
      kind: 'images',
      placeholder: 'Upload your logo, photos, or design inspiration images.',
      helper: 'Optional compressed images visible to both you and your freelancer.',
    },
    {
      id: 'additional_requirements',
      label: 'Additional requirements',
      kind: 'textarea',
      maxLength: 1000,
      placeholder: 'Target launch timeline, domain/hosting notes, languages, contact info, or special requests...',
    },
  ],
};

export function getRequirementFormConfig(typeId?: WebsiteTypeId | string | null): CategoryFormConfig {
  const safeId: WebsiteTypeId =
    typeId && typeId in WEBSITE_TYPES ? (typeId as WebsiteTypeId) : 'custom';
  const meta = WEBSITE_TYPES[safeId];
  const formKey: CoreCategoryId =
    safeId === 'bakery' || safeId === 'tailoring' || safeId === 'ecommerce'
      ? safeId
      : 'custom';

  const shortLabel =
    safeId === 'ecommerce' ? 'Shopping / E-commerce' : meta.label;

  return {
    id: safeId,
    label: safeId === 'ecommerce' ? 'Shopping / E-commerce' : meta.label,
    shortLabel,
    tagline: meta.tagline,
    accentBg: meta.accentBg,
    accentBorder: meta.accentBorder,
    accentText: meta.accentText,
    fields: CATEGORY_REQUIREMENT_FIELDS[formKey],
  };
}

export function makeRequirementChoiceTargetId(category: WebsiteTypeId, fieldId: string): string {
  return `reqform_${category}_${fieldId}`.slice(0, 100);
}

export function makeRequirementCommentTargetId(category: WebsiteTypeId, fieldId: string): string {
  return `reqform:${category}:${fieldId}`.slice(0, 128);
}

export function makeReplyTargetId(parentCommentId: string): string {
  return `reply:${parentCommentId}`.slice(0, 128);
}

export function isReplyTargetId(targetId: string): boolean {
  return targetId.startsWith('reply:');
}

export function getReplyParentId(targetId: string): string {
  return targetId.slice('reply:'.length);
}
