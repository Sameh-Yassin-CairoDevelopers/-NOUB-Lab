/**
 * Generalized Multi-Advertiser Brand Kits & Animated Ad Templates for NOUB Studio.
 *
 * Unlimited advertisers supported. `4B` and `Ocean Foods / Lambada` are seeded strictly
 * as removable initial demo Brand Kits inside a reusable architecture.
 */

export type AdTemplateId =
  | 'motion_graphics'
  | 'animated_logo'
  | 'product_reveal'
  | 'lower_third'
  | 'full_screen_ad'
  | 'side_screen_ad'
  | 'sponsor_banner';

export type AdAnimationStyle = 'slide_fade' | 'zoom_reveal' | 'wipe_clean' | 'pulse_glow';
export type AdSurfaceMode = 'dark' | 'light' | 'brand_gradient';

export interface AdTemplateMeta {
  id: AdTemplateId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  defaultDurationSec: number;
}

export const AD_TEMPLATES: AdTemplateMeta[] = [
  {
    id: 'full_screen_ad',
    labelAr: 'إعلان شاشة كاملة',
    labelEn: 'Full Screen Ad',
    descAr: 'فاصل إعلاني كامل بصوت وشعار المعلن',
    defaultDurationSec: 5.5,
  },
  {
    id: 'side_screen_ad',
    labelAr: 'شاشة جانبية (L-Banner)',
    labelEn: 'Side Screen Ad',
    descAr: 'ظهور جانبي أنيق أثناء استمرار المذيع',
    defaultDurationSec: 6.5,
  },
  {
    id: 'product_reveal',
    labelAr: 'كشف المنتج (Reveal)',
    labelEn: 'Product Reveal',
    descAr: 'بطاقة عرض للمنتج مع تسليط ضوء ووصف',
    defaultDurationSec: 5.0,
  },
  {
    id: 'animated_logo',
    labelAr: 'تحريك الشعار (Logo)',
    labelEn: 'Animated Logo',
    descAr: 'ظهور خاطف ومميز للشعار مع الشعار اللفظي',
    defaultDurationSec: 3.5,
  },
  {
    id: 'motion_graphics',
    labelAr: 'موشن جرافيك إعلاني',
    labelEn: 'Motion Graphics',
    descAr: 'شرائح متحركة بنقاط البيع الرئيسية',
    defaultDurationSec: 6.0,
  },
  {
    id: 'lower_third',
    labelAr: 'شريط سفلي (Lower Third)',
    labelEn: 'Lower Third',
    descAr: 'شريط رعاية غير مزعج أسفل الشاشة',
    defaultDurationSec: 5.5,
  },
  {
    id: 'sponsor_banner',
    labelAr: 'بانر الراعي العلوي',
    labelEn: 'Sponsor Banner',
    descAr: 'شارة راعي الحلقة في زاوية البث',
    defaultDurationSec: 8.0,
  },
];

export interface AdvertiserBrandKit {
  id: string;
  isDemoSeed?: boolean;
  nameAr: string;
  nameEn: string;
  productNameAr: string;
  productDescAr: string;
  taglineAr: string;
  taglineEn: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceMode: AdSurfaceMode;
  logoDataUrl: string | null;
  productImageUrl: string | null;
  /** Optional saved mic/imported voiceover clip ID in IndexedDB so ad audio is reusable everywhere */
  voiceoverClipId: string | null;
  voiceoverClipName: string | null;
  musicAssetId: string | null;
  sfxAssetId: string | null;
  defaultTemplate: AdTemplateId;
  defaultAnimation: AdAnimationStyle;
  defaultDurationSec: number;
  /** Default repeat frequency inside a 3–4 min episode */
  repeatCount: number;
  placementTimesSec: number[];
  updatedAt: string;
}

export interface ScheduledAdAppearance {
  id: string;
  brandKitId: string;
  templateId: AdTemplateId;
  animation: AdAnimationStyle;
  startSec: number;
  durationSec: number;
  muted?: boolean;
}

const BRAND_KITS_KEY = 'noub_studio_brand_kits_v1';

export function getInitialDemoBrandKits(): AdvertiserBrandKit[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'kit_demo_4b',
      isDemoSeed: true,
      nameAr: '4B للنقل الذكي',
      nameEn: '4B Smart Mobility',
      productNameAr: 'تطبيق 4B للتوصيل والتنقل',
      productDescAr: 'رحلات أسرع وتكلفة أوضح داخل المدينة مع دعم فوري على مدار الساعة.',
      taglineAr: 'طريقك الأذكى كل يوم',
      taglineEn: 'Smart Mobility Everyday',
      primaryColor: '#0F172A',
      secondaryColor: '#F59E0B',
      accentColor: '#38BDF8',
      surfaceMode: 'dark',
      logoDataUrl: null,
      productImageUrl: null,
      voiceoverClipId: null,
      voiceoverClipName: null,
      musicAssetId: 'noub_ad_sting',
      sfxAssetId: 'noub_whoosh_sfx',
      defaultTemplate: 'full_screen_ad',
      defaultAnimation: 'zoom_reveal',
      defaultDurationSec: 5.5,
      repeatCount: 2,
      placementTimesSec: [28, 128],
      updatedAt: now,
    },
    {
      id: 'kit_demo_lambada',
      isDemoSeed: true,
      nameAr: 'Ocean Foods — لمبادا',
      nameEn: 'Ocean Foods — Lambada',
      productNameAr: 'مقرمشات ومأكولات لمبادا البحرية',
      productDescAr: 'جودة طازجة ومذاق مميز يجمع العائلة في كل مناسبة.',
      taglineAr: 'طعم يبدأ من المحيط',
      taglineEn: 'Fresh Taste from the Ocean',
      primaryColor: '#FFFFFF',
      secondaryColor: '#0EA5E9',
      accentColor: '#0369A1',
      surfaceMode: 'light',
      logoDataUrl: null,
      productImageUrl: null,
      voiceoverClipId: null,
      voiceoverClipName: null,
      musicAssetId: 'noub_reveal_chime',
      sfxAssetId: 'noub_info_pop_sfx',
      defaultTemplate: 'product_reveal',
      defaultAnimation: 'slide_fade',
      defaultDurationSec: 5.0,
      repeatCount: 2,
      placementTimesSec: [72, 168],
      updatedAt: now,
    },
  ];
}

export function loadBrandKits(): AdvertiserBrandKit[] {
  if (typeof localStorage === 'undefined') return getInitialDemoBrandKits();
  try {
    const raw = localStorage.getItem(BRAND_KITS_KEY);
    if (!raw) return getInitialDemoBrandKits();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return getInitialDemoBrandKits();
    return parsed as AdvertiserBrandKit[];
  } catch {
    return getInitialDemoBrandKits();
  }
}

export function saveBrandKits(kits: AdvertiserBrandKit[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(BRAND_KITS_KEY, JSON.stringify(kits));
}

export function createBrandKitRecord(
  partial: Partial<AdvertiserBrandKit> & { nameAr: string },
): AdvertiserBrandKit {
  return {
    id: `kit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    isDemoSeed: false,
    nameAr: partial.nameAr,
    nameEn: partial.nameEn || partial.nameAr,
    productNameAr: partial.productNameAr || partial.nameAr,
    productDescAr: partial.productDescAr || 'وصف مختصر للمنتج أو الخدمة الإعلانية.',
    taglineAr: partial.taglineAr || 'راعي رسمي للحلقة',
    taglineEn: partial.taglineEn || 'Official Episode Sponsor',
    primaryColor: partial.primaryColor || '#0F172A',
    secondaryColor: partial.secondaryColor || '#10B981',
    accentColor: partial.accentColor || '#F59E0B',
    surfaceMode: partial.surfaceMode || 'dark',
    logoDataUrl: partial.logoDataUrl ?? null,
    productImageUrl: partial.productImageUrl ?? null,
    voiceoverClipId: partial.voiceoverClipId ?? null,
    voiceoverClipName: partial.voiceoverClipName ?? null,
    musicAssetId: partial.musicAssetId ?? 'noub_ad_sting',
    sfxAssetId: partial.sfxAssetId ?? 'noub_whoosh_sfx',
    defaultTemplate: partial.defaultTemplate ?? 'side_screen_ad',
    defaultAnimation: partial.defaultAnimation ?? 'slide_fade',
    defaultDurationSec: partial.defaultDurationSec ?? 5.5,
    repeatCount: partial.repeatCount ?? 1,
    placementTimesSec: partial.placementTimesSec ?? [45],
    updatedAt: new Date().toISOString(),
  };
}

/** Generates evenly spaced ad placements inside an episode timeline */
export function buildScheduledAdsFromKit(
  kit: AdvertiserBrandKit,
  totalEpisodeSec: number,
): ScheduledAdAppearance[] {
  const count = Math.max(1, Math.min(8, kit.repeatCount || 1));
  const safeDur = Math.max(2, Math.min(18, kit.defaultDurationSec || 5));
  const results: ScheduledAdAppearance[] = [];
  if (kit.placementTimesSec.length > 0 && kit.placementTimesSec.length === count) {
    kit.placementTimesSec.forEach((t, i) => {
      results.push({
        id: `ad_${kit.id}_${i}`,
        brandKitId: kit.id,
        templateId: kit.defaultTemplate,
        animation: kit.defaultAnimation,
        startSec: Math.max(0, Math.min(Math.max(0, totalEpisodeSec - safeDur), t)),
        durationSec: safeDur,
      });
    });
    return results;
  }
  const usable = Math.max(safeDur * count, totalEpisodeSec - 12);
  const step = usable / (count + 1);
  for (let i = 0; i < count; i++) {
    results.push({
      id: `ad_${kit.id}_${i}`,
      brandKitId: kit.id,
      templateId: kit.defaultTemplate,
      animation: kit.defaultAnimation,
      startSec: Math.round(step * (i + 1)),
      durationSec: safeDur,
    });
  }
  return results;
}
