import type {
  ActiveStudioSetId,
  ChairStyleSwapId,
  DecorAddKind,
  DecorElementKey,
  DecorPlacementZone,
  DeskFinishId,
  DeskShapeSwapId,
  FloorFinishId,
  LightingMoodId,
  StudioDecorItem,
  StudioDecorState,
  WallToneId,
} from '../types/studio';
import { getStudioAnchorPlacements } from './showCatalog';

export interface DecorElementMeta {
  key: DecorElementKey;
  labelAr: string;
  labelEn: string;
  availableInSets: ActiveStudioSetId[] | 'all';
}

export const DECOR_ELEMENTS_CATALOG: DecorElementMeta[] = [
  { key: 'desk', labelAr: 'المكتب / الطاولة الرئيسية', labelEn: 'Main Desk / Table', availableInSets: 'all' },
  { key: 'chairs', labelAr: 'كراسي المذيعين', labelEn: 'Anchor Chairs', availableInSets: 'all' },
  { key: 'mainScreen', labelAr: 'الشاشة / اللوحة الخلفية', labelEn: 'Main Backdrop / Screen', availableInSets: 'all' },
  {
    key: 'sideScreens',
    labelAr: 'الشاشات الجانبية (بيانات / راعي)',
    labelEn: 'Side Totems & Wing Screens',
    availableInSets: 'all',
  },
  {
    key: 'productStage',
    labelAr: 'منصة المنتج / إكسسوار الطاولة',
    labelEn: 'Product Stage / Center Props',
    availableInSets: ['brand_demo_stage', 'talk_lounge', 'extended_stage'],
  },
  {
    key: 'bookcase',
    labelAr: 'المكتبة والألواح المعمارية',
    labelEn: 'Bookcase & Acoustic Slats',
    availableInSets: ['daylight_loft', 'talk_lounge', 'brand_demo_stage', 'weather_glass', 'extended_stage'],
  },
  {
    key: 'plants',
    labelAr: 'النباتات والأحواض',
    labelEn: 'Studio Greenery & Planters',
    availableInSets: ['daylight_loft', 'weather_glass', 'talk_lounge', 'brand_demo_stage', 'extended_stage'],
  },
  {
    key: 'lamps',
    labelAr: 'الإضاءة الديكورية (أباجورات)',
    labelEn: 'Editorial & Floor Lamps',
    availableInSets: ['daylight_loft', 'talk_lounge', 'curved_news', 'brand_demo_stage', 'extended_stage'],
  },
  { key: 'micsTablets', labelAr: 'المايكروفونات والأجهزة اللوحية', labelEn: 'Mics & Script Tablets', availableInSets: 'all' },
  { key: 'mugs', labelAr: 'أكواب الاستوديو', labelEn: 'Studio Coffee Mugs', availableInSets: 'all' },
];

export interface DecorAddMeta {
  kind: DecorAddKind;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  footprintRadius: number;
  allowedZones: DecorPlacementZone[];
  recommendedSets: ActiveStudioSetId[];
}

export const DECOR_ADD_CATALOG: DecorAddMeta[] = [
  {
    kind: 'ad_banner',
    labelAr: 'استاند / بانر إعلاني',
    labelEn: 'Ad Standee Banner',
    descAr: 'حامل إعلاني قابل للتخصيص حسب المشروع',
    descEn: 'Customizable display banner for active project',
    footprintRadius: 0.42,
    allowedZones: ['left_front', 'right_front', 'left_back', 'right_back', 'beside_desk_left', 'beside_desk_right', 'extended_left', 'extended_right'],
    recommendedSets: ['brand_demo_stage', 'daylight_loft', 'tech_lab', 'curved_news', 'extended_stage'],
  },
  {
    kind: 'armchair',
    labelAr: 'كرسي فوتيه إضافي',
    labelEn: 'Plush Armchair',
    descAr: 'كرسي ضيف مريح يتوجه تلقائياً نحو الحوار',
    descEn: 'Velvet lounge armchair auto-angled toward conversation',
    footprintRadius: 0.50,
    allowedZones: ['beside_desk_left', 'beside_desk_right', 'left_front', 'right_front', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'talk_lounge', 'weather_glass', 'extended_stage'],
  },
  {
    kind: 'guest_chair',
    labelAr: 'كرسي مذيع / ضيف رسمي',
    labelEn: 'Guest Executive Chair',
    descAr: 'مقعد إضافي للضيف أو المحلل بجانب المكتب',
    descEn: 'Tailored guest seat positioned beside main desk',
    footprintRadius: 0.44,
    allowedZones: ['beside_desk_left', 'beside_desk_right', 'left_front', 'right_front', 'extended_left', 'extended_right'],
    recommendedSets: ['curved_news', 'sports_arena', 'tech_lab', 'brand_demo_stage', 'extended_stage'],
  },
  {
    kind: 'extra_screen',
    labelAr: 'شاشة عرض جانبية',
    labelEn: 'Vertical Studio Monitor',
    descAr: 'شاشة عرض حية للبيانات والإحصائيات والمنتج',
    descEn: 'Pedestal broadcast screen synced with active show',
    footprintRadius: 0.48,
    allowedZones: ['left_back', 'right_back', 'behind_hosts', 'beside_desk_left', 'beside_desk_right', 'extended_left', 'extended_right'],
    recommendedSets: ['brand_demo_stage', 'tech_lab', 'sports_arena', 'weather_glass', 'extended_stage'],
  },
  {
    kind: 'plant',
    labelAr: 'نبتة استوديو داخلية',
    labelEn: 'Architectural Planter',
    descAr: 'إضافة لمسة خضراء طبيعية تكسر حدة الخلفية',
    descEn: 'Biophilic greenery adding organic warmth & depth',
    footprintRadius: 0.36,
    allowedZones: ['left_back', 'right_back', 'left_front', 'right_front', 'behind_hosts', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'weather_glass', 'talk_lounge', 'brand_demo_stage', 'extended_stage'],
  },
  {
    kind: 'product_display',
    labelAr: 'منصة عرض منتج 3D',
    labelEn: 'Product Hero Pedestal',
    descAr: 'عمود عرض مضيء للمنتجات الإعلانية والعبوات',
    descEn: 'Illuminated display pedestal for commercial product shots',
    footprintRadius: 0.44,
    allowedZones: ['beside_desk_left', 'beside_desk_right', 'left_front', 'right_front', 'center_front', 'extended_left', 'extended_right'],
    recommendedSets: ['brand_demo_stage', 'tech_lab', 'daylight_loft', 'extended_stage'],
  },
  {
    kind: 'side_table',
    labelAr: 'طاولة جانبية ديكورية',
    labelEn: 'Accent Side Table',
    descAr: 'طاولة رخام وخشب دائرية للضيافة أو العروض الخفيفة',
    descEn: 'Round marble & walnut cocktail side table',
    footprintRadius: 0.40,
    allowedZones: ['beside_desk_left', 'beside_desk_right', 'center_front', 'left_front', 'right_front', 'extended_left', 'extended_right'],
    recommendedSets: ['talk_lounge', 'daylight_loft', 'weather_glass', 'extended_stage'],
  },
  {
    kind: 'lighting_unit',
    labelAr: 'وحدة إضاءة استوديو',
    labelEn: 'Studio Softbox Stand',
    descAr: 'كشاف إضاءة سوفت بوكس على حامل ثلاثي',
    descEn: 'Tripod softbox lighting fixture for studio depth',
    footprintRadius: 0.36,
    allowedZones: ['left_back', 'right_back', 'left_front', 'right_front', 'extended_left', 'extended_right'],
    recommendedSets: ['extended_stage', 'brand_demo_stage', 'daylight_loft', 'tech_lab'],
  },
  {
    kind: 'shelving_unit',
    labelAr: 'وحدة رفوف ومكتبة',
    labelEn: 'Studio Shelving Unit',
    descAr: 'وحدة تخزين ورفوف معمارية للخلفية',
    descEn: 'Open shelving unit for background styling',
    footprintRadius: 0.56,
    allowedZones: ['left_back', 'right_back', 'behind_hosts', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'talk_lounge', 'extended_stage'],
  },
  {
    kind: 'wall_panel',
    labelAr: 'لوح جداري معماري',
    labelEn: 'Acoustic Wall Panel',
    descAr: 'لوح خلفي قابل للتلوين وتحديد الحجم',
    descEn: 'Movable acoustic panel for spatial framing',
    footprintRadius: 0.42,
    allowedZones: ['left_back', 'right_back', 'behind_hosts', 'extended_left', 'extended_right'],
    recommendedSets: ['daylight_loft', 'brand_demo_stage', 'extended_stage'],
  },
];

export interface DecorZoneMeta {
  id: DecorPlacementZone;
  labelAr: string;
  labelEn: string;
  baseX: number;
  baseZ: number;
  lookTowardCenter: boolean;
}

export const DECOR_ZONES: DecorZoneMeta[] = [
  { id: 'left_back', labelAr: 'يسار خلف', labelEn: 'Left Back', baseX: -2.28, baseZ: -1.35, lookTowardCenter: true },
  { id: 'behind_hosts', labelAr: 'خلف المذيعين', labelEn: 'Behind Hosts', baseX: 0.0, baseZ: -1.68, lookTowardCenter: false },
  { id: 'right_back', labelAr: 'يمين خلف', labelEn: 'Right Back', baseX: 2.28, baseZ: -1.35, lookTowardCenter: true },
  { id: 'beside_desk_left', labelAr: 'بجوار المكتب (يسار)', labelEn: 'Beside Desk Left', baseX: -1.72, baseZ: 0.25, lookTowardCenter: true },
  { id: 'beside_desk_right', labelAr: 'بجوار المكتب (يمين)', labelEn: 'Beside Desk Right', baseX: 1.72, baseZ: 0.25, lookTowardCenter: true },
  { id: 'left_front', labelAr: 'يسار أمام الكاميرا', labelEn: 'Left Near Camera', baseX: -1.96, baseZ: 1.05, lookTowardCenter: true },
  { id: 'center_front', labelAr: 'وسط المقدمة', labelEn: 'Center Front', baseX: 0.0, baseZ: 1.24, lookTowardCenter: false },
  { id: 'right_front', labelAr: 'يمين أمام الكاميرا', labelEn: 'Right Near Camera', baseX: 1.96, baseZ: 1.05, lookTowardCenter: true },
  { id: 'extended_left', labelAr: 'المنطقة الممتدة (يسار)', labelEn: 'Extended Bay Left', baseX: -3.25, baseZ: -0.35, lookTowardCenter: true },
  { id: 'extended_right', labelAr: 'المنطقة الممتدة (يمين)', labelEn: 'Extended Bay Right', baseX: 3.25, baseZ: -0.35, lookTowardCenter: true },
];

export const DESK_SHAPE_OPTIONS: { id: DeskShapeSwapId; labelAr: string; labelEn: string }[] = [
  { id: 'studio_default', labelAr: 'طاولة الاستوديو الافتراضية', labelEn: 'Studio Default' },
  { id: 'l_editorial', labelAr: 'طاولة تحرير L-Shape', labelEn: 'Editorial L-Desk' },
  { id: 'curved_news', labelAr: 'طاولة أخبار منحنية', labelEn: 'Curved News Desk' },
  { id: 'round_lounge', labelAr: 'طاولة حوار دائرية منخفضة', labelEn: 'Low Round Coffee Table' },
  { id: 'compact_podium', labelAr: 'بوديوم عروض وتقديم', labelEn: 'Commercial Brand Podium' },
];

export const CHAIR_STYLE_OPTIONS: { id: ChairStyleSwapId; labelAr: string; labelEn: string }[] = [
  { id: 'studio_default', labelAr: 'كراسي الاستوديو الأصلية', labelEn: 'Studio Default Chairs' },
  { id: 'executive_dark', labelAr: 'تنفيذي جلد كحلي/فحمي', labelEn: 'Executive Charcoal Leather' },
  { id: 'executive_camel', labelAr: 'تنفيذي جلد جملي دافئ', labelEn: 'Executive Cognac Camel' },
  { id: 'velvet_armchair', labelAr: 'فوتيه مخمل بنفسجي ملكي', labelEn: 'Royal Plum Velvet Lounge' },
  { id: 'emerald_armchair', labelAr: 'فوتيه مخمل زمردي', labelEn: 'Emerald Velvet Armchair' },
];

export const DESK_FINISH_OPTIONS: { id: DeskFinishId; labelAr: string; labelEn: string; swatch: string }[] = [
  { id: 'default', labelAr: 'الافتراضي', labelEn: 'Default', swatch: '#64748b' },
  { id: 'walnut', labelAr: 'جوز داكن', labelEn: 'Dark Walnut', swatch: '#3b2416' },
  { id: 'warm_oak', labelAr: 'بلوط دافئ', labelEn: 'Warm Oak', swatch: '#9c734b' },
  { id: 'marble_white', labelAr: 'رخام أبيض', labelEn: 'White Marble', swatch: '#f1f5f9' },
  { id: 'smoked_glass', labelAr: 'زجاج مدخن', labelEn: 'Smoked Glass', swatch: '#0f172a' },
];

export const FLOOR_FINISH_OPTIONS: { id: FloorFinishId; labelAr: string; labelEn: string; swatch: string }[] = [
  { id: 'default', labelAr: 'الافتراضي', labelEn: 'Default', swatch: '#334155' },
  { id: 'dark_espresso', labelAr: 'باركيه إسبريسو', labelEn: 'Espresso Wood', swatch: '#2b1e15' },
  { id: 'slate_graphite', labelAr: 'جرافيت معماري', labelEn: 'Slate Graphite', swatch: '#1a2230' },
  { id: 'warm_oak', labelAr: 'خشب دافئ', labelEn: 'Warm Oak', swatch: '#6e5239' },
  { id: 'travertine', labelAr: 'ترافرتين فاتح', labelEn: 'Travertine Stone', swatch: '#cbbba3' },
];

export const WALL_TONE_OPTIONS: { id: WallToneId; labelAr: string; labelEn: string; swatch: string }[] = [
  { id: 'default', labelAr: 'الافتراضي', labelEn: 'Default', swatch: '#475569' },
  { id: 'deep_teal', labelAr: 'بترولي معماري', labelEn: 'Petrol Teal', swatch: '#1a363c' },
  { id: 'midnight_cobalt', labelAr: 'كوبالت عميق', labelEn: 'Midnight Cobalt', swatch: '#102542' },
  { id: 'warm_sand', labelAr: 'رملي دافئ', labelEn: 'Warm Limestone', swatch: '#b8a68e' },
  { id: 'studio_pearl', labelAr: 'لؤلؤي ناصع', labelEn: 'Bright Pearl', swatch: '#e8eef5' },
];

export const LIGHTING_MOOD_OPTIONS: { id: LightingMoodId; labelAr: string; labelEn: string }[] = [
  { id: 'default', labelAr: 'إضاءة القالب الأصلية', labelEn: 'Studio Default Lighting' },
  { id: 'daylight_editorial', labelAr: 'نهاري متباين (Key + Rim)', labelEn: 'Editorial Daylight Contrast' },
  { id: 'warm_golden', labelAr: 'دافئ حواري (3200K)', labelEn: 'Warm Talk Golden' },
  { id: 'crisp_commercial', labelAr: 'إعلاني ناصع للعرض (5600K)', labelEn: 'Crisp Commercial Demo' },
  { id: 'evening_dramatic', labelAr: 'درامي مسائي عميق', labelEn: 'Evening Dramatic Contrast' },
];

export function createDefaultDecorState(): StudioDecorState {
  return {
    spaceMode: 'standard',
    visibility: {
      desk: true,
      chairs: true,
      mainScreen: true,
      sideScreens: true,
      bookcase: true,
      plants: true,
      lamps: true,
      mugs: true,
      micsTablets: true,
      productStage: true,
    },
    addedItems: [],
    swaps: {
      deskShape: 'studio_default',
      chairStyle: 'studio_default',
      deskFinish: 'default',
      floorFinish: 'default',
      wallTone: 'default',
      lightingMood: 'default',
    },
  };
}

export function getVisibleElementControlsForSet(setId: ActiveStudioSetId): DecorElementMeta[] {
  return DECOR_ELEMENTS_CATALOG.filter(
    (meta) => meta.availableInSets === 'all' || meta.availableInSets.includes(setId),
  );
}

export function getDecorAddMeta(kind: DecorAddKind): DecorAddMeta {
  return DECOR_ADD_CATALOG.find((d) => d.kind === kind) ?? DECOR_ADD_CATALOG[0];
}

export function getAllowedZonesForKind(kind: DecorAddKind): DecorZoneMeta[] {
  const meta = getDecorAddMeta(kind);
  return DECOR_ZONES.filter((z) => meta.allowedZones.includes(z.id));
}

export interface ResolvedPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  adjustedForCollision: boolean;
}

/**
 * Deterministic collision-free placement resolver:
 * 1) Anchors placed item into its selected semantic zone.
 * 2) Applies minor nudge away from Host A/B seats, desk core footprint, and other added items
 *    so props never stack or clip into seated presenters.
 */
export function resolveDecorPlacement(
  item: StudioDecorItem,
  priorResolved: ResolvedPlacement[],
  setId: ActiveStudioSetId,
): ResolvedPlacement {
  const zoneMeta = DECOR_ZONES.find((z) => z.id === item.zone) ?? DECOR_ZONES[0];
  const itemMeta = getDecorAddMeta(item.kind);
  const seats = getStudioAnchorPlacements(setId);

  // If user manually placed the item via Spatial Click-to-Place or sliders, honor exact coordinates within studio bounds
  const isExtended =
    setId === 'extended_stage' || item.zone === 'extended_left' || item.zone === 'extended_right';
  const maxX = isExtended ? 4.4 : 3.4;
  const maxZBack = isExtended ? -3.2 : -2.45;
  const userRotRad = ((item.rotationOffsetDeg ?? 0) * Math.PI) / 180;
  const elevation = Math.max(0, Math.min(2.2, item.elevation ?? 0));

  const computeFacingRot = (px: number, pz: number): number => {
    switch (item.facingMode) {
      case 'toward_camera':
        return 0;
      case 'side':
        return px < 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
      case 'toward_host':
        return Math.atan2(-px, -0.15 - pz);
      case 'custom':
        return 0;
      default:
        return zoneMeta.lookTowardCenter ? Math.atan2(-px, 0.4 - pz) * 0.55 : 0;
    }
  };

  if (item.customPosition) {
    const cx = Math.max(-maxX, Math.min(maxX, item.customPosition[0]));
    const cy = Math.max(0, Math.min(2.2, item.customPosition[1] + elevation));
    const cz = Math.max(maxZBack, Math.min(2.0, item.customPosition[2]));
    return {
      x: Number(cx.toFixed(3)),
      y: Number(cy.toFixed(3)),
      z: Number(cz.toFixed(3)),
      rotY: Number((computeFacingRot(cx, cz) + userRotRad).toFixed(3)),
      adjustedForCollision: false,
    };
  }

  let x = zoneMeta.baseX;
  let z = zoneMeta.baseZ;

  // Fine studio-specific tuning for brand_demo_stage where left pedestal sits at (-1.46, 0.14)
  if (setId === 'brand_demo_stage' && item.zone === 'beside_desk_left') {
    x = -2.24;
    z = 0.72;
  }

  // Obstacles: both seated anchors + central desk core + any already-placed added items
  const obstacles: { x: number; z: number; r: number }[] = [
    { x: seats.A.position[0], z: seats.A.position[2], r: 0.52 },
    { x: seats.B.position[0], z: seats.B.position[2], r: 0.52 },
    { x: 0, z: 0.56, r: 0.92 },
    ...priorResolved.map((p) => ({ x: p.x, z: p.z, r: 0.62 })),
  ];

  let adjustedForCollision = false;
  for (let pass = 0; pass < 4; pass++) {
    for (const obs of obstacles) {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minDist = obs.r + itemMeta.footprintRadius;
      if (dist < minDist) {
        adjustedForCollision = true;
        const pushX = dist > 0.01 ? dx / dist : x >= 0 ? 1 : -1;
        const pushZ = dist > 0.01 ? dz / dist : z >= 0 ? 0.45 : -0.45;
        const shift = minDist - dist + 0.08;
        x += pushX * shift;
        z += pushZ * shift;
      }
    }
  }

  x = Math.max(-maxX, Math.min(maxX, x));
  z = Math.max(maxZBack, Math.min(1.85, z));

  return {
    x: Number(x.toFixed(3)),
    y: Number(elevation.toFixed(3)),
    z: Number(z.toFixed(3)),
    rotY: Number((computeFacingRot(x, z) + userRotRad).toFixed(3)),
    adjustedForCollision,
  };
}
