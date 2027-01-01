import type { ActiveStudioSetId, DecorAddKind, DecorPlacementZone } from '../types/studio';

export type ComponentCategory =
  | 'desk'
  | 'seating'
  | 'screen'
  | 'banner'
  | 'lighting'
  | 'decor'
  | 'product_display'
  | 'storage'
  | 'surface';

export interface StudioComponentCategoryMeta {
  id: ComponentCategory;
  labelAr: string;
  labelEn: string;
}

export const COMPONENT_CATEGORIES: StudioComponentCategoryMeta[] = [
  { id: 'desk', labelAr: 'المكاتب والطاولات', labelEn: 'Desks & Tables' },
  { id: 'seating', labelAr: 'الكراسي ومقاعد الضيوف', labelEn: 'Seating' },
  { id: 'screen', labelAr: 'الشاشات', labelEn: 'Screens' },
  { id: 'banner', labelAr: 'البانرات واللوحات', labelEn: 'Banners & Boards' },
  { id: 'lighting', labelAr: 'وحدات الإضاءة', labelEn: 'Lighting Units' },
  { id: 'decor', labelAr: 'النباتات والديكورات', labelEn: 'Plants & Decor' },
  { id: 'product_display', labelAr: 'منصات عرض المنتجات', labelEn: 'Product Displays' },
  { id: 'storage', labelAr: 'الرفوف والتخزين', labelEn: 'Storage & Shelving' },
  { id: 'surface', labelAr: 'الخلفية والجدران', labelEn: 'Backdrop & Walls' },
];

export interface StudioComponentDef {
  id: string;
  category: ComponentCategory;
  kind: DecorAddKind;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  modelStoragePath?: string;
  footprintRadius: number;
  dimensionsM: { w: number; h: number; d: number };
  availableMaterials: string[];
  availableColors: string[];
  allowedZones: DecorPlacementZone[];
  recommendedSets: ActiveStudioSetId[];
  defaultScale: number;
  defaultRotationY: number;
  capabilities: {
    scalable: boolean;
    rotatable: boolean;
    movable: boolean;
    toggleable: boolean;
  };
}

/**
 * Data-driven, extensible studio component registry.
 * Add entries here or load them dynamically from Supabase `studio_components`
 * without modifying any UI drawer components.
 */
export const DEFAULT_COMPONENT_LIBRARY: StudioComponentDef[] = [
  {
    id: 'desk_side_accent',
    category: 'desk',
    kind: 'side_table',
    nameAr: 'طاولة جانبية ديكورية',
    nameEn: 'Accent Side Table',
    descAr: 'طاولة دائرية للضيافة أو عرض العناصر الصغيرة',
    descEn: 'Round marble & walnut side table for hospitality or props',
    footprintRadius: 0.40,
    dimensionsM: { w: 0.64, h: 0.56, d: 0.64 },
    availableMaterials: ['marble_white', 'walnut', 'warm_oak'],
    availableColors: ['#f4efe6', '#3b2416', '#0f172a', '#9c734b'],
    allowedZones: [
      'beside_desk_left',
      'beside_desk_right',
      'center_front',
      'left_front',
      'right_front',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['talk_lounge', 'daylight_loft', 'weather_glass', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'chair_velvet_armchair',
    category: 'seating',
    kind: 'armchair',
    nameAr: 'كرسي فوتيه إضافي',
    nameEn: 'Plush Armchair',
    descAr: 'مقعد ضيف مريح يتوجه تلقائياً نحو الحوار',
    descEn: 'Upholstered lounge armchair auto-angled toward the desk',
    footprintRadius: 0.50,
    dimensionsM: { w: 0.78, h: 0.84, d: 0.78 },
    availableMaterials: ['velvet', 'linen', 'leather'],
    availableColors: ['#14532d', '#3b2a4a', '#92542b', '#1e293b', '#0f4c5c'],
    allowedZones: [
      'beside_desk_left',
      'beside_desk_right',
      'left_front',
      'right_front',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['daylight_loft', 'talk_lounge', 'weather_glass', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'chair_guest_exec',
    category: 'seating',
    kind: 'guest_chair',
    nameAr: 'كرسي ضيف رسمي',
    nameEn: 'Guest Executive Chair',
    descAr: 'مقعد إضافي للضيف أو المحلل بجانب المكتب أو في المنطقة الممتدة',
    descEn: 'Tailored guest seat beside the desk or in extended bays',
    footprintRadius: 0.44,
    dimensionsM: { w: 0.66, h: 1.10, d: 0.62 },
    availableMaterials: ['leather', 'fabric'],
    availableColors: ['#8b5a36', '#181c24', '#1e3a5f', '#475569'],
    allowedZones: [
      'beside_desk_left',
      'beside_desk_right',
      'left_front',
      'right_front',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['curved_news', 'sports_arena', 'tech_lab', 'brand_demo_stage', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'screen_vertical_monitor',
    category: 'screen',
    kind: 'extra_screen',
    nameAr: 'شاشة عرض جانبية',
    nameEn: 'Studio Display Monitor',
    descAr: 'شاشة عرض على حامل للبيانات أو الشرائح أو المنتج',
    descEn: 'Pedestal monitor synced with active show graphics',
    footprintRadius: 0.48,
    dimensionsM: { w: 0.92, h: 1.70, d: 0.22 },
    availableMaterials: ['brushed_metal', 'matte_black'],
    availableColors: ['#0f172a', '#1e293b', '#334155'],
    allowedZones: [
      'left_back',
      'right_back',
      'behind_hosts',
      'beside_desk_left',
      'beside_desk_right',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['brand_demo_stage', 'tech_lab', 'sports_arena', 'weather_glass', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'banner_standee',
    category: 'banner',
    kind: 'ad_banner',
    nameAr: 'استاند / بانر إعلاني',
    nameEn: 'Standing Brand Banner',
    descAr: 'حامل إعلاني قابل للتخصيص لاسم المشروع أو الراعي التجريبي',
    descEn: 'Reusable display standee for studio branding or sample sponsors',
    footprintRadius: 0.42,
    dimensionsM: { w: 0.62, h: 1.72, d: 0.28 },
    availableMaterials: ['brushed_metal', 'brass'],
    availableColors: ['#1e293b', '#c2954e', '#0284c7'],
    allowedZones: [
      'left_front',
      'right_front',
      'left_back',
      'right_back',
      'beside_desk_left',
      'beside_desk_right',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['brand_demo_stage', 'daylight_loft', 'tech_lab', 'curved_news', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'light_softbox_stand',
    category: 'lighting',
    kind: 'lighting_unit',
    nameAr: 'وحدة إضاءة استوديو',
    nameEn: 'Studio Softbox Stand',
    descAr: 'كشاف استوديو على حامل ثلاثي لإضافة عمق سينمائي للمساحة',
    descEn: 'Tripod softbox lighting fixture adding authentic studio depth',
    footprintRadius: 0.36,
    dimensionsM: { w: 0.56, h: 1.92, d: 0.56 },
    availableMaterials: ['matte_black', 'brushed_metal'],
    availableColors: ['#0f172a', '#fef3c7', '#e0f2fe'],
    allowedZones: [
      'left_back',
      'right_back',
      'left_front',
      'right_front',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['extended_stage', 'brand_demo_stage', 'daylight_loft', 'tech_lab'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'decor_studio_plant',
    category: 'decor',
    kind: 'plant',
    nameAr: 'نبتة استوديو داخلية',
    nameEn: 'Architectural Planter',
    descAr: 'عنصر نباتي يكسر حدة الجدران ويضيف دفئاً طبيعياً',
    descEn: 'Biophilic greenery adding organic depth and contrast',
    footprintRadius: 0.36,
    dimensionsM: { w: 0.54, h: 1.38, d: 0.54 },
    availableMaterials: ['ceramic', 'terracotta'],
    availableColors: ['#e5e7eb', '#7c2d12', '#1f2937'],
    allowedZones: [
      'left_back',
      'right_back',
      'left_front',
      'right_front',
      'behind_hosts',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['daylight_loft', 'weather_glass', 'talk_lounge', 'brand_demo_stage', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'display_product_pedestal',
    category: 'product_display',
    kind: 'product_display',
    nameAr: 'منصة عرض منتج 3D',
    nameEn: 'Product Hero Pedestal',
    descAr: 'عمود عرض مضيء للمنتجات الإعلانية والعبوات',
    descEn: 'Illuminated display pedestal for commercial product showcases',
    footprintRadius: 0.44,
    dimensionsM: { w: 0.66, h: 1.10, d: 0.66 },
    availableMaterials: ['painted_matte', 'brass', 'marble_white'],
    availableColors: ['#0f2544', '#1e293b', '#f8fafc', '#14532d'],
    allowedZones: [
      'beside_desk_left',
      'beside_desk_right',
      'left_front',
      'right_front',
      'center_front',
      'extended_left',
      'extended_right',
    ],
    recommendedSets: ['brand_demo_stage', 'tech_lab', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'storage_shelf_unit',
    category: 'storage',
    kind: 'shelving_unit',
    nameAr: 'وحدة رفوف ومكتبة',
    nameEn: 'Studio Shelving Unit',
    descAr: 'مكتبة معمارية مفتوحة تضيف عمقاً للخلفية',
    descEn: 'Open architectural shelving unit for background styling',
    footprintRadius: 0.56,
    dimensionsM: { w: 1.20, h: 1.95, d: 0.36 },
    availableMaterials: ['walnut', 'warm_oak', 'matte_black'],
    availableColors: ['#3b2416', '#9c734b', '#1e293b'],
    allowedZones: ['left_back', 'right_back', 'behind_hosts', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'talk_lounge', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
  {
    id: 'surface_accent_panel',
    category: 'surface',
    kind: 'wall_panel',
    nameAr: 'لوح جداري معماري',
    nameEn: 'Acoustic Wall Panel',
    descAr: 'لوح خلفي قابل للتلوين وتحديد الحجم لتقسيم المساحة',
    descEn: 'Movable acoustic slat panel for framing custom zones',
    footprintRadius: 0.42,
    dimensionsM: { w: 1.15, h: 2.40, d: 0.10 },
    availableMaterials: ['acoustic_slats', 'painted_matte', 'travertine'],
    availableColors: ['#1a363c', '#102542', '#b8a68e', '#e8eef5'],
    allowedZones: ['left_back', 'right_back', 'behind_hosts', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'brand_demo_stage', 'extended_stage'],
    defaultScale: 1,
    defaultRotationY: 0,
    capabilities: { scalable: true, rotatable: true, movable: true, toggleable: true },
  },
];

export function mergeComponentLibraries(
  base: StudioComponentDef[],
  remote: StudioComponentDef[],
): StudioComponentDef[] {
  const byId = new Map<string, StudioComponentDef>();
  for (const item of base) byId.set(item.id, item);
  for (const item of remote) byId.set(item.id, item);
  return Array.from(byId.values());
}

export function getComponentDefById(
  library: StudioComponentDef[],
  id: string | undefined,
  fallbackKind?: DecorAddKind,
): StudioComponentDef | undefined {
  if (id) {
    const exact = library.find((c) => c.id === id);
    if (exact) return exact;
  }
  if (fallbackKind) {
    return library.find((c) => c.kind === fallbackKind);
  }
  return library[0];
}
