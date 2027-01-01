import type {
  ActiveStudioSetId,
  AnchorSeatPlacement,
  BreakBumperPreset,
  CameraMotionPreset,
  CameraShotId,
  CameraShotPreset,
  ShowTheme,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioLayoutId,
} from '../types/studio';

export const BREAK_BUMPER_PRESETS: BreakBumperPreset[] = [
  { id: 'none', labelAr: 'بدون فاصل', labelEn: 'No Break', defaultDurationSec: 0 },
  { id: 'channel_ident', labelAr: 'فاصل NOUB Studio (2.5ث)', labelEn: 'NOUB Studio Ident (2.5s)', defaultDurationSec: 2.5 },
  { id: 'ad_4b', labelAr: 'إعلان تجريبي: فور بي 4B (6ث)', labelEn: 'Demo Ad: 4B (6s)', defaultDurationSec: 6.0 },
  { id: 'ad_lambada', labelAr: 'إعلان تجريبي: لمبادا (6.5ث)', labelEn: 'Demo Ad: Lambada (6.5s)', defaultDurationSec: 6.5 },
];

export const STUDIO_LAYOUT_META: Record<
  StudioLayoutId,
  { labelAr: string; labelEn: string }
> = {
  curved_news: { labelAr: 'استوديو أخبار منحني', labelEn: 'Curved Newsroom' },
  weather_glass: { labelAr: 'شرفة بانورامية للطقس', labelEn: 'Skyline Glass Atrium' },
  sports_arena: { labelAr: 'ساحة الأرينا الرياضية', labelEn: 'Sports Arena Set' },
  talk_lounge: { labelAr: 'صالون حواري فاخر', labelEn: 'Luxury Talk Lounge' },
  tech_lab: { labelAr: 'منصة التقنية والمستقبل', labelEn: 'Futuristic Tech Stage' },
};

export interface StudioConceptPreviewMeta {
  id: Exclude<StudioConceptPreviewId, 'none'>;
  code: 'A' | 'C' | 'E';
  labelAr: string;
  labelEn: string;
  subtitleAr: string;
  subtitleEn: string;
  useCaseAr: string;
  useCaseEn: string;
  accentHex: string;
  bgToneHex: string;
}

export const STUDIO_CONCEPT_PREVIEWS: StudioConceptPreviewMeta[] = [
  {
    id: 'daylight_loft',
    code: 'A',
    labelAr: 'استوديو التحرير النهاري (A)',
    labelEn: 'Daylight Editorial Loft (A)',
    subtitleAr: 'نوافذ ضوء طبيعي · بترولي وجوزي داكن ضد رخام كريمي · كراسي جملي',
    subtitleEn: 'Natural daylight windows · Deep petrol/walnut vs cream travertine · Cognac chairs',
    useCaseAr: 'مناسب للبرامج والحوارات والنشرات',
    useCaseEn: 'For shows, news & editorial talk',
    accentHex: '#B45309',
    bgToneHex: '#18373E',
  },
  {
    id: 'brand_demo_stage',
    code: 'C',
    labelAr: 'منصة المنتجات والإعلانات (C)',
    labelEn: 'Brand & Demo Stage (C)',
    subtitleAr: 'أرضية جرافيت داكنة · كوبالت وأعمدة مضيئة ضد جدار لؤلؤي · منصة 3D',
    subtitleEn: 'Deep slate plinth · Midnight-cobalt accents vs pearl cyclorama · 3D product stage',
    useCaseAr: 'مناسب للإعلانات واستعراض المنتجات',
    useCaseEn: 'For commercial ads & product demos',
    accentHex: '#0284C7',
    bgToneHex: '#102542',
  },
  {
    id: 'extended_stage',
    code: 'E',
    labelAr: 'الاستوديو الممتد متعدد المناطق (E)',
    labelEn: 'Extended Multi-Zone Stage (E)',
    subtitleAr: 'مساحة أوسع · جناح ضيوف يساراً ومنصة عرض يميناً مع إضاءة سقفية',
    subtitleEn: 'Wider cyclorama · Left guest lounge zone, right product display & truss lights',
    useCaseAr: 'مناسب للضيوف والإعلانات والديكورات المخصصة',
    useCaseEn: 'For multi-guest shows, demos & large custom sets',
    accentHex: '#0EA5E9',
    bgToneHex: '#132234',
  },
];

export function getStudioAnchorPlacements(setId: ActiveStudioSetId): {
  A: AnchorSeatPlacement;
  B: AnchorSeatPlacement;
  C: AnchorSeatPlacement;
} {
  if (setId === 'daylight_loft') {
    return {
      A: { position: [-0.34, 0, -0.05], rotationY: 0.30 },
      B: { position: [0.76, 0, 0.14], rotationY: -0.44 },
      C: { position: [1.56, 0, 0.28], rotationY: -0.52 },
    };
  }
  if (setId === 'brand_demo_stage') {
    return {
      A: { position: [-0.06, 0, -0.04], rotationY: 0.18 },
      B: { position: [0.84, 0, 0.10], rotationY: -0.32 },
      C: { position: [1.58, 0, 0.24], rotationY: -0.44 },
    };
  }
  if (setId === 'extended_stage') {
    return {
      A: { position: [-0.68, 0, -0.08], rotationY: 0.18 },
      B: { position: [0.68, 0, -0.08], rotationY: -0.18 },
      C: { position: [1.62, 0, 0.20], rotationY: -0.42 },
    };
  }
  return {
    A: { position: [-0.62, 0, -0.02], rotationY: 0.14 },
    B: { position: [0.62, 0, -0.02], rotationY: -0.14 },
    C: { position: [1.56, 0, 0.24], rotationY: -0.38 },
  };
}

export const CAMERA_SHOTS: CameraShotPreset[] = [
  {
    id: 'wide',
    labelAr: 'عامة واسعة',
    labelEn: 'Wide Two-Shot',
    position: [0, 1.38, 3.08],
    target: [0, 0.96, 0.12],
    fov: 38,
  },
  {
    id: 'twoShotTight',
    labelAr: 'ثنائية قريبة',
    labelEn: 'Tight Two-Shot',
    position: [0, 1.34, 2.26],
    target: [0, 1.08, 0.04],
    fov: 35,
  },
  {
    id: 'hostA',
    labelAr: 'المذيع (أ)',
    labelEn: 'Host A Close-Up',
    position: [-0.46, 1.32, 1.48],
    target: [-0.62, 1.15, 0.06],
    fov: 30,
  },
  {
    id: 'hostB',
    labelAr: 'المذيعة (ب)',
    labelEn: 'Host B Close-Up',
    position: [0.46, 1.32, 1.48],
    target: [0.62, 1.15, 0.06],
    fov: 30,
  },
  {
    id: 'otsA',
    labelAr: 'من خلف كتف (أ)',
    labelEn: 'OTS Left',
    position: [-1.14, 1.36, 1.34],
    target: [0.62, 1.14, 0.04],
    fov: 32,
  },
  {
    id: 'otsB',
    labelAr: 'من خلف كتف (ب)',
    labelEn: 'OTS Right',
    position: [1.14, 1.36, 1.34],
    target: [-0.62, 1.14, 0.04],
    fov: 32,
  },
  {
    id: 'hero',
    labelAr: 'جانبية سينمائية',
    labelEn: 'Cinema Hero',
    position: [1.56, 1.42, 2.38],
    target: [-0.04, 0.98, 0.08],
    fov: 36,
  },
  {
    id: 'backWide',
    labelAr: 'زاوية علوية',
    labelEn: 'Crane Overview',
    position: [-1.62, 1.92, 2.95],
    target: [0, 0.95, 0.05],
    fov: 40,
  },
];

export const CAMERA_MOTIONS: CameraMotionPreset[] = [
  { id: 'smooth', labelAr: 'انتقال ناعم', labelEn: 'Smooth Move' },
  { id: 'cut', labelAr: 'قطع مباشر', labelEn: 'Hard Cut' },
  { id: 'zoomIn', labelAr: 'زوم دخول', labelEn: 'Slow Zoom In' },
  { id: 'zoomOut', labelAr: 'زوم خروج', labelEn: 'Pull Zoom Out' },
  { id: 'whipPan', labelAr: 'انتقال سريع', labelEn: 'Whip Pan' },
  { id: 'orbitSlow', labelAr: 'دوران سينمائي', labelEn: 'Slow Orbit' },
];

export const SHOW_THEMES: ShowTheme[] = [
  {
    id: 'economy',
    layoutId: 'curved_news',
    nameAr: 'الاقتصاد والأعمال',
    nameEn: 'Economy & Markets',
    tagAr: 'مباشر · أسواق المال',
    tagEn: 'LIVE · GLOBAL MARKETS',
    defaultLowerThirdAr: 'تداولات اليوم وأبرز مؤشرات الأسواق العالمية',
    defaultLowerThirdEn: 'Daily Market Moves & Global Economic Indicators',
    defaultSubheadAr: 'نشرة الاقتصاد — NOUB Studio',
    defaultSubheadEn: 'NOUB Business — Live Desk',
    tickerAr: [
      'مؤشر نوب للأسهم الإقليمية يرتفع بنسبة 1.8% مع افتتاح الجلسة المسائية',
      'الذهب يسجل مستويات قياسية جديدة وسط توقعات خفض الفائدة',
      'برعاية فور بي لنقل الركاب الذكي · رحلتك أسرع وأكثر أماناً',
    ],
    tickerEn: [
      'NOUB Regional Index climbs 1.8% at the evening opening bell',
      'Gold hits fresh highs ahead of anticipated rate adjustments',
      'Sponsored by 4B Smart Passenger Transport — Safe & seamless rides',
    ],
    accentHex: '#D9A441',
    accentSecondaryHex: '#10B981',
    bgDarkHex: '#061423',
    bgMidHex: '#0D2A42',
    deskLedHex: '#F59E0B',
    keyLightHex: '#FFF6E8',
    fillLightHex: '#93C5FD',
    rimLightHex: '#F59E0B',
    ambientIntensity: 0.96,
    defaultAnchors: ['host_m01', 'host_f01'],
    sampleSegments: [
      {
        headlineAr: 'صعود المؤشرات الإقليمية وارتفاع أسعار الذهب',
        headlineEn: 'Regional Markets Climb as Gold Sets New Highs',
        subheadAr: 'نشرة الاقتصاد — NOUB Studio',
        subheadEn: 'NOUB Economy Desk',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم مشاهدينا الكرام في نشرة الاقتصاد من NOUB Studio، برعاية فور بي لنقل الركاب الذكي.',
            textEn: 'Welcome to NOUB Economy Desk, brought to you by 4B Smart Passenger Transport.',
            cameraShot: 'wide',
            cameraMotion: 'zoomIn',
            midCutShot: 'hostA',
          },
          {
            speaker: 'B',
            textAr: 'سجلت المؤشرات الإقليمية مكاسب لافتة اليوم، لكن هل يستمر هذا الزخم؟',
            textEn: 'Regional indices posted strong gains today — will that momentum hold?',
            cameraShot: 'hostB',
            cameraMotion: 'whipPan',
          },
          {
            speaker: 'A',
            textAr: 'سؤال مهم جداً، عندك مثلاً قطاع الطاقة النظيفة والتقنية اللي قادوا الارتفاع بأكثر من ثلاثة بالمئة.',
            textEn: 'Great question — clean energy and tech led the rally, rising over three percent.',
            cameraShot: 'otsB',
            cameraMotion: 'smooth',
          },
        ],
      },
      {
        headlineAr: 'توقعات المحللين وجلسة الغد',
        headlineEn: 'Analyst Outlook Ahead of Tomorrow',
        subheadAr: 'فقرة التحليل المالي',
        subheadEn: 'Market Analysis',
        beats: [
          {
            speaker: 'B',
            textAr: 'أعطني مثالاً واضحاً للمستثمر الفردي.',
            textEn: 'Give us a clear example for everyday investors.',
            cameraShot: 'keep',
            cameraMotion: 'smooth',
          },
          {
            speaker: 'A',
            textAr: 'تنويع المحفظة ومتابعة نتائج الربع القادم بهدوء هما مفتاح القرار الذكي في هذه المرحلة.',
            textEn: 'Diversification and steady focus on upcoming earnings remain key right now.',
            cameraShot: 'twoShotTight',
            cameraMotion: 'zoomOut',
          },
        ],
      },
    ],
  },
  {
    id: 'weather',
    layoutId: 'weather_glass',
    nameAr: 'أخبار الجو والطقس',
    nameEn: 'Weather & Climate',
    tagAr: 'مباشر · الأرصاد الجوية',
    tagEn: 'LIVE · METEOROLOGY',
    defaultLowerThirdAr: 'طقس معتدل نهاراً ونسمات لطيفة مساءً على أغلب المدن',
    defaultLowerThirdEn: 'Mild Sunny Afternoon & Pleasant Evening Breeze',
    defaultSubheadAr: 'نشرة الطقس — NOUB Studio',
    defaultSubheadEn: 'NOUB Weather — Live Atrium',
    tickerAr: [
      'القاهرة 28° مشمس • دبي 31° صحو • الرياض 29° معتدل • الإسكندرية 24° نسيم بحري',
      'انخفاض طفيف في درجات الحرارة خلال ساعات الليل المتأخرة',
      'تنقل مريح وآمن مع فور بي لنقل الركاب الذكي في كل الأحوال الجوية',
    ],
    tickerEn: [
      'Cairo 28°C Sunny • Dubai 31°C Clear • Riyadh 29°C Mild • Alexandria 24°C Breeze',
      'Gentle cooling trend expected during late evening hours',
      'Ride comfortably in every forecast with 4B Smart Passenger Transport',
    ],
    accentHex: '#38BDF8',
    accentSecondaryHex: '#FBBF24',
    bgDarkHex: '#0A2C4A',
    bgMidHex: '#1D6B9F',
    deskLedHex: '#38BDF8',
    keyLightHex: '#FFFBEF',
    fillLightHex: '#BAE6FD',
    rimLightHex: '#FCD34D',
    ambientIntensity: 1.25,
    defaultAnchors: ['host_f02', 'host_m02'],
    sampleSegments: [
      {
        headlineAr: 'حالة الطقس اليوم ودرجات الحرارة المتوقعة',
        headlineEn: 'Today’s Forecast & Evening Temperatures',
        subheadAr: 'الأرصاد الجوية — NOUB Studio',
        subheadEn: 'NOUB Weather Atrium',
        beats: [
          {
            speaker: 'A',
            textAr: 'مرحباً بكم في نشرة الطقس من الاستوديو البانورامي لـ NOUB Studio! أجواء لطيفة ومشمسة اليوم.',
            textEn: 'Welcome to NOUB Weather from our glass atrium! Bright, pleasant skies are in store today.',
            cameraShot: 'hero',
            cameraMotion: 'orbitSlow',
          },
          {
            speaker: 'B',
            textAr: 'وننصح المسافرين مساءً باصطحاب معطف خفيف لأن الرياح تنشط قليلاً على السواحل.',
            textEn: 'Evening travelers should bring a light jacket as coastal breezes pick up after sunset.',
            cameraShot: 'hostB',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
  {
    id: 'sports',
    layoutId: 'sports_arena',
    nameAr: 'الاستوديو الرياضي',
    nameEn: 'Sports Arena',
    tagAr: 'مباشر · ملاعب نوب',
    tagEn: 'LIVE · MATCH CENTER',
    defaultLowerThirdAr: 'تحليل شامل لقمة الجولة وأبرز لقطات المباريات',
    defaultLowerThirdEn: 'Full Matchday Breakdown & Championship Highlights',
    defaultSubheadAr: 'أرينا نوب الرياضية',
    defaultSubheadEn: 'NOUB Sports Arena',
    tickerAr: [
      'قمة الجولة تنطلق مساء اليوم وسط حضور جماهيري كامل العدد',
      'انطلاق معسكر الإعداد للبطولة القارية بمشاركة نخبة النجوم',
      'فور بي لنقل الركاب الذكي توصلك للاستاد في الوقت المحدد',
    ],
    tickerEn: [
      'Tonight’s derby kicks off under a sold-out stadium atmosphere',
      'Continental championship camp opens with headline talent',
      'Arrive right on time for kickoff with 4B Smart Passenger Transport',
    ],
    accentHex: '#22C55E',
    accentSecondaryHex: '#F97316',
    bgDarkHex: '#051A13',
    bgMidHex: '#0C4630',
    deskLedHex: '#22C55E',
    keyLightHex: '#F8FFFA',
    fillLightHex: '#86EFAC',
    rimLightHex: '#34D399',
    ambientIntensity: 1.02,
    defaultAnchors: ['host_m03', 'host_f03'],
    sampleSegments: [
      {
        headlineAr: 'قمة الجولة: التشكيلة المتوقعة ومفاتيح الفوز',
        headlineEn: 'Matchday Preview: Lineups & Keys to Victory',
        subheadAr: 'أرينا نوب الرياضية',
        subheadEn: 'NOUB Sports Arena',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم عشاق الرياضة في أرينا نوب! ليلة كروية نارية بانتظارنا الليلة.',
            textEn: 'Welcome sports fans to NOUB Arena! An unforgettable night of football awaits.',
            cameraShot: 'wide',
            cameraMotion: 'whipPan',
          },
          {
            speaker: 'B',
            textAr: 'من برأيك سيحسم وسط الملعب؟',
            textEn: 'Who takes control of midfield tonight?',
            cameraShot: 'hostB',
            cameraMotion: 'zoomIn',
          },
          {
            speaker: 'A',
            textAr: 'الضغط العالي والسرعة على الأطراف هما الورقة الرابحة في الشوط الأول.',
            textEn: 'High pressing and pace on the wings will decide the opening half.',
            cameraShot: 'hostA',
            cameraMotion: 'cut',
          },
        ],
      },
    ],
  },
  {
    id: 'breaking',
    layoutId: 'curved_news',
    nameAr: 'الأخبار العاجلة',
    nameEn: 'Breaking News',
    tagAr: 'عاجل · تغطية خاصة',
    tagEn: 'BREAKING · SPECIAL',
    defaultLowerThirdAr: 'تغطية إخبارية متواصلة لأهم التطورات الإقليمية والدولية',
    defaultLowerThirdEn: 'Continuous Coverage of Key Global Developments',
    defaultSubheadAr: 'عاجل — NOUB Studio',
    defaultSubheadEn: 'NOUB Breaking News',
    tickerAr: [
      'متابعة حية من شبكة مراسلي NOUB Studio حول العالم على مدار الساعة',
      'بيان مشترك يؤكد تعزيز التعاون الاقتصادي والاستثماري بين العواصم',
      'تحديثات فورية كل ربع ساعة عبر شاشة NOUB Studio',
    ],
    tickerEn: [
      'Live reporting around the clock from NOUB correspondents worldwide',
      'Joint statement affirms expanded economic and trade cooperation',
      'Updates every fifteen minutes on NOUB Studio',
    ],
    accentHex: '#EF4444',
    accentSecondaryHex: '#F8FAFC',
    bgDarkHex: '#1D0609',
    bgMidHex: '#4F0F16',
    deskLedHex: '#EF4444',
    keyLightHex: '#FFFFFF',
    fillLightHex: '#FCA5A5',
    rimLightHex: '#EF4444',
    ambientIntensity: 0.94,
    defaultAnchors: ['host_m04', 'host_f04'],
    sampleSegments: [
      {
        headlineAr: 'عاجل: تغطية مباشرة لآخر التطورات الدولية',
        headlineEn: 'Breaking: Live Coverage of Major Updates',
        subheadAr: 'غرفة الأخبار الرئيسية',
        subheadEn: 'Main Newsroom',
        beats: [
          {
            speaker: 'A',
            textAr: 'مشاهدينا الكرام نحييكم في هذه التغطية الإخبارية المباشرة من غرفة أخبار NOUB Studio.',
            textEn: 'Good evening — welcome to our live news coverage from the NOUB Newsroom.',
            cameraShot: 'hostA',
            cameraMotion: 'zoomIn',
          },
          {
            speaker: 'B',
            textAr: 'نرصد لكم أدق التفاصيل والتصريحات الرسمية فور ورودها مباشرة على الهواء.',
            textEn: 'We bring you verified developments and official statements as they arrive.',
            cameraShot: 'twoShotTight',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
  {
    id: 'tech',
    layoutId: 'tech_lab',
    nameAr: 'التطبيقات الذكية والتقنية',
    nameEn: 'Smart Apps & Tech',
    tagAr: 'مباشر · التطبيقات الذكية',
    tagEn: 'LIVE · SMART APPS',
    defaultLowerThirdAr: 'تطبيقات نقل الركاب الذكية في مصر: المميزات والعيوب ومستقبل السوق',
    defaultLowerThirdEn: 'Smart Ride-Hailing Apps in Egypt: Pros, Cons & Future',
    defaultSubheadAr: 'برنامج التطبيقات الذكية — برعاية 4B وأوشن فودز لمبادا',
    defaultSubheadEn: 'NOUB Smart Apps — Sponsored by 4B & Ocean Foods Lambada',
    tickerAr: [
      'حصرياً: تطبيق «وكالة» للمزايدات والسوق المفتوح والتجارة والبيع والشراء ينطلق قريباً في السوق المصري',
      'حصرياً: تطبيق «دارو» لبيع وإيجار العقارات وحجز الشقق والفيلات وخدمات رجال الأعمال وخدمات العرب قريباً',
      'الحلقة برعاية تطبيق «فور بي 4B» لنقل الركاب الذكي وشركة «أوشن فودز» — بسكويت لمبادا',
      'تطبيقات النقل الذكي تشهد توسعاً متسارعاً مع تزايد الطلب على الأمان والشفافية في التسعير',
    ],
    tickerEn: [
      'Exclusive: «Wekala» auctions, open marketplace & trading app launching soon in Egypt',
      'Exclusive: «Daro» real estate sales, rentals, apartments/villas booking & business services launching soon',
      'Sponsored by 4B Smart Passenger Transport & Ocean Foods Lambada',
      'Smart mobility platforms expand rapidly as riders demand safety & fair pricing',
    ],
    accentHex: '#06B6D4',
    accentSecondaryHex: '#818CF8',
    bgDarkHex: '#071329',
    bgMidHex: '#13305E',
    deskLedHex: '#22D3EE',
    keyLightHex: '#F0F9FF',
    fillLightHex: '#A5F3FC',
    rimLightHex: '#818CF8',
    ambientIntensity: 1.12,
    defaultAnchors: ['host_m05', 'host_f03'],
    sampleSegments: [
      {
        headlineAr: 'التطبيقات الذكية وانتشار نقل الركاب في مصر',
        headlineEn: 'Smart Apps & Ride-Hailing Growth in Egypt',
        subheadAr: 'الحلقة الأولى — برعاية 4B وأوشن فودز لمبادا',
        subheadEn: 'Episode 1 — Sponsored by 4B & Lambada',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم مشاهدينا الكرام في أولى حلقات برنامج التطبيقات الذكية على NOUB Studio! اليوم نناقش موضوعاً يهم كل بيت مصري وهو تطبيقات نقل الركاب الذكية وانتشارها الواسع.',
            textEn: 'Welcome to episode one of Smart Apps on NOUB Studio! Today we explore ride-hailing apps and their rapid growth in Egypt.',
            cameraShot: 'wide',
            cameraMotion: 'zoomIn',
            midCutShot: 'hostA',
            pauseAfterMs: 260,
          },
          {
            speaker: 'B',
            textAr: 'أهلاً بك يا زياد وأهلاً بكل مشاهدينا! فعلاً يا ترى ما هي أكبر المميزات والعيوب اللي لمسها الشارع المصري في تطبيقات النقل الذكي خلال الفترة الأخيرة؟',
            textEn: 'Great to be here! What are the real pros and cons Egyptians are experiencing with smart ride-hailing apps?',
            cameraShot: 'hostB',
            cameraMotion: 'whipPan',
            pauseAfterMs: 260,
          },
          {
            speaker: 'A',
            textAr: 'سؤال في الصميم! أبرز المميزات هي السهولة وتتبع الرحلة عبر الخريطة ووضوح المسار، لكن في المقابل هناك تحديات مهمة مثل ارتفاع العمولة وتذبذب الأسعار وقت الذروة. نأخذ فاصلاً سريعاً مع راعينا الرسمي ونعود لنكمل النقاش.',
            textEn: 'Ease of booking and live GPS tracking are huge wins, while high commissions and surge pricing remain real challenges. Let us take a quick break with our sponsor.',
            cameraShot: 'otsB',
            cameraMotion: 'smooth',
            pauseAfterMs: 260,
            breakAfter: 'ad_4b',
            breakDurationSec: 6.0,
          },
        ],
      },
      {
        headlineAr: 'احتياجات الشارع المصري: حقوق الكابتن ومصلحة العميل',
        headlineEn: 'What Egypt Needs: Captain Rights & Rider Benefits',
        subheadAr: 'تحقيق التوازن العادل في النقل الذكي',
        subheadEn: 'Balancing Drivers & Passengers',
        beats: [
          {
            speaker: 'B',
            textAr: 'أهلاً بكم تاني معانا مشاهدينا الكرام! نعود لسؤال مهم جداً: إيه اللي محتاجه الشعب المصري فعلاً من تطبيقات النقل الذكي؟',
            textEn: 'Welcome back everyone! What does the Egyptian commuter truly need from smart transport platforms?',
            cameraShot: 'twoShotTight',
            cameraMotion: 'zoomIn',
            pauseAfterMs: 260,
          },
          {
            speaker: 'A',
            textAr: 'العميل يبحث عن ثلاثة أشياء بسيطة: سعر عادل وثابت قبل الرحلة، سيارة نظيفة ومريحة، وأمان كامل مع دعم فني حقيقي يرد فوراً.',
            textEn: 'Riders want three simple things: fair upfront fares, clean comfortable cars, and safety backed by responsive human support.',
            cameraShot: 'hostA',
            cameraMotion: 'smooth',
            midCutShot: 'hero',
            pauseAfterMs: 260,
          },
          {
            speaker: 'B',
            textAr: 'وطبعاً ده مش هينجح من غير ما نهتم بمطالب الكابتن نفسه! الكابتن محتاج عمولة عادلة، وحوافز حقيقية، وحماية قانونية وفنية أثناء الشغل عشان يقدم أفضل خدمة للعميل.',
            textEn: 'And none of that works without supporting captains with fair commissions, honest incentives, and real protection on the road.',
            cameraShot: 'hostB',
            cameraMotion: 'zoomIn',
            pauseAfterMs: 260,
            breakAfter: 'ad_lambada',
            breakDurationSec: 6.5,
          },
        ],
      },
      {
        headlineAr: 'منصات مصرية جديدة: تطبيق وكالة وتطبيق دارو',
        headlineEn: 'New Egyptian Platforms: Wekala & Daro',
        subheadAr: 'برعاية فور بي لنقل الركاب الذكي وأوشن فودز لمبادا',
        subheadEn: 'Brought to you by 4B & Ocean Foods Lambada',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم تاني معانا بعد الفاصل اللذيذ مع لمبادا من أوشن فودز! مش بس النقل الذكي هو اللي بيتطور في مصر، كمان تطبيقات البيع والشراء زي أوليكس ودوبيزل بتشهد منافسة قوية.',
            textEn: 'Welcome back after our break with Lambada from Ocean Foods! Beyond mobility, Egypt’s marketplace apps are evolving fast too.',
            cameraShot: 'wide',
            cameraMotion: 'orbitSlow',
            pauseAfterMs: 260,
          },
          {
            speaker: 'B',
            textAr: 'ومعانا خبر حصري مهم: قريباً بينطلق في السوق المصري تطبيق «وكالة» للمزايدات والسوق المفتوح والتجارة، وكمان تطبيق «دارو» لبيع وإيجار العقارات وحجز الشقق والفيلات وخدمات رجال الأعمال وخدمات العرب.',
            textEn: 'And exclusive news: Wekala for auctions and open-market trading, plus Daro for real estate rentals, villas, and business services are launching soon in Egypt.',
            cameraShot: 'otsA',
            cameraMotion: 'smooth',
            pauseAfterMs: 260,
          },
          {
            speaker: 'A',
            textAr: 'نشكر لكم حسن المتابعة! كانت هذه الحلقة برعاية تطبيق نقل الركاب الذكي فور بي، وشركة أوشن فودز ومنتجاتها المميزة لمبادا. نلتقيكم في الحلقة القادمة بكل جديد!',
            textEn: 'Thank you for watching! This episode was proudly sponsored by 4B Smart Passenger Transport and Ocean Foods Lambada. See you next time!',
            cameraShot: 'twoShotTight',
            cameraMotion: 'zoomOut',
            pauseAfterMs: 260,
            breakAfter: 'channel_ident',
            breakDurationSec: 2.5,
          },
        ],
      },
    ],
  },
  {
    id: 'culture',
    layoutId: 'talk_lounge',
    nameAr: 'الثقافة والفنون',
    nameEn: 'Culture & Arts',
    tagAr: 'مباشر · صالون نوب',
    tagEn: 'LIVE · ARTS LOUNGE',
    defaultLowerThirdAr: 'أمسية حوارية عن الفن المعاصر والأدب والموسيقى',
    defaultLowerThirdEn: 'Evening Dialogue on Contemporary Art, Books & Music',
    defaultSubheadAr: 'صالون الثقافة — NOUB Studio',
    defaultSubheadEn: 'NOUB Culture Lounge',
    tickerAr: [
      'افتتاح المعرض الدولي للخط العربي والفنون البصرية بمشاركة 40 فناناً',
      'صدور ترجمات جديدة لروائع الأدب الكلاسيكي والمعاصر هذا الشهر',
      'أمسيات موسيقية تحيي التراث في دار الأوبرا الكبرى',
    ],
    tickerEn: [
      'International calligraphy and visual arts exhibition opens with 40 artists',
      'New literary translations debut across bookstores this month',
      'Orchestra evenings celebrate classical heritage this weekend',
    ],
    accentHex: '#C084FC',
    accentSecondaryHex: '#F59E0B',
    bgDarkHex: '#1A1026',
    bgMidHex: '#35204D',
    deskLedHex: '#C084FC',
    keyLightHex: '#FFF5E8',
    fillLightHex: '#D8B4FE',
    rimLightHex: '#F59E0B',
    ambientIntensity: 0.96,
    defaultAnchors: ['host_f05', 'host_m06'],
    sampleSegments: [
      {
        headlineAr: 'حوار دافئ بين الفن الكلاسيكي والمعاصر',
        headlineEn: 'A Warm Dialogue Between Classic & Modern Art',
        subheadAr: 'صالون نوب الثقافي',
        subheadEn: 'NOUB Arts Lounge',
        beats: [
          {
            speaker: 'A',
            textAr: 'مساء الإبداع والذوق الرفيع في صالون نوب الثقافي.',
            textEn: 'Good evening and welcome to the NOUB Culture Lounge.',
            cameraShot: 'wide',
            cameraMotion: 'zoomIn',
          },
          {
            speaker: 'B',
            textAr: 'جمال الفن أنه يجمع بين أصالة الماضي وروح الحاضر في لغة واحدة يفهمها الجميع.',
            textEn: 'The beauty of art is uniting timeless craft with modern expression.',
            cameraShot: 'otsA',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
  {
    id: 'morning',
    layoutId: 'weather_glass',
    nameAr: 'البرنامج الصباحي',
    nameEn: 'Morning Live',
    tagAr: 'مباشر · صباح نوب',
    tagEn: 'LIVE · GOOD MORNING',
    defaultLowerThirdAr: 'أهلاً بصباح جديد · فقرات منوعة ونصائح ليوم مشرق',
    defaultLowerThirdEn: 'A Bright New Day · Lifestyle & Inspiring Stories',
    defaultSubheadAr: 'صباح نوب — يومياً على الهواء',
    defaultSubheadEn: 'NOUB Morning Live',
    tickerAr: [
      'صباحكم سعيد مشاهدينا الكرام · نتمنى لكم يوماً مليئاً بالطاقة والإنجاز',
      'ابدأ مشوارك الصباحي بكل سهولة مع فور بي لنقل الركاب الذكي',
      'فقراتنا اليوم: الصحة، ريادة الأعمال، وأجمل أخبار الصباح',
    ],
    tickerEn: [
      'Good morning viewers — wishing you an energized day ahead',
      'Start your morning commute effortlessly with 4B Smart Transport',
      'Today: wellness tips, entrepreneurship, and uplifting headlines',
    ],
    accentHex: '#F59E0B',
    accentSecondaryHex: '#38BDF8',
    bgDarkHex: '#1F3A56',
    bgMidHex: '#4E82AD',
    deskLedHex: '#FBBF24',
    keyLightHex: '#FFF6E0',
    fillLightHex: '#BAE6FD',
    rimLightHex: '#FBBF24',
    ambientIntensity: 1.25,
    defaultAnchors: ['host_m02', 'host_f06'],
    sampleSegments: [
      {
        headlineAr: 'صباح الخير: طاقة إيجابية وبداية يوم جميل',
        headlineEn: 'Good Morning: Positive Energy to Start Your Day',
        subheadAr: 'صباح نوب المباشر',
        subheadEn: 'NOUB Morning Show',
        beats: [
          {
            speaker: 'A',
            textAr: 'صباح الخير وأهلاً بكم في حلقة جديدة ومشرقة من صباح نوب!',
            textEn: 'Good morning and welcome to a bright new episode of NOUB Morning!',
            cameraShot: 'wide',
            cameraMotion: 'smooth',
          },
          {
            speaker: 'B',
            textAr: 'نتمنى لكم صباحاً سعيداً ومليئاً بالنجاح مع باقة مميزة من فقراتنا اليوم.',
            textEn: 'Wishing you a joyful morning filled with inspiring conversations.',
            cameraShot: 'twoShotTight',
            cameraMotion: 'zoomIn',
          },
        ],
      },
    ],
  },
  {
    id: 'health',
    layoutId: 'tech_lab',
    nameAr: 'الصحة والحياة',
    nameEn: 'Health & Wellness',
    tagAr: 'مباشر · عيادة نوب',
    tagEn: 'LIVE · WELLNESS LAB',
    defaultLowerThirdAr: 'التغذية المتوازنة والنوم الصحي وأهم أسرار النشاط اليومي',
    defaultLowerThirdEn: 'Balanced Nutrition, Restorative Sleep & Vitality',
    defaultSubheadAr: 'صحتك تهمنا — NOUB Studio',
    defaultSubheadEn: 'NOUB Wellness Stage',
    tickerAr: [
      'دراسة حديثة تؤكد دور المشي اليومي ثلاثين دقيقة في تعزيز صحة القلب',
      'أخصائيو التغذية يوصون بتوازن الماء والخضروات الطازجة يومياً',
      'تابعوا استشارات مبسطة كل أسبوع عبر NOUB Studio',
    ],
    tickerEn: [
      'Daily 30-minute walks boost cardiovascular vitality and mood',
      'Specialists highlight hydration and fresh seasonal greens daily',
      'Practical wellness insights every week on NOUB Studio',
    ],
    accentHex: '#14B8A6',
    accentSecondaryHex: '#84CC16',
    bgDarkHex: '#062626',
    bgMidHex: '#105A59',
    deskLedHex: '#2DD4BF',
    keyLightHex: '#FFFDF7',
    fillLightHex: '#99F6E4',
    rimLightHex: '#2DD4BF',
    ambientIntensity: 1.15,
    defaultAnchors: ['host_f02', 'host_m05'],
    sampleSegments: [
      {
        headlineAr: 'عادات يومية بسيطة لحياة أكثر نشاطاً',
        headlineEn: 'Simple Daily Habits for Lasting Energy',
        subheadAr: 'عيادة نوب الصحية',
        subheadEn: 'NOUB Wellness Stage',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم مشاهدينا في برنامج صحتك تهمنا عبر NOUB Studio.',
            textEn: 'Welcome to NOUB Wellness — helping you feel your best every day.',
            cameraShot: 'hostA',
            cameraMotion: 'zoomIn',
          },
          {
            speaker: 'B',
            textAr: 'خطوات صغيرة مثل النوم المنتظم والمشي اليومي تصنع فرقاً رائعاً في صحتك.',
            textEn: 'Simple steps like steady sleep and daily walking make a remarkable difference.',
            cameraShot: 'twoShotTight',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
  {
    id: 'cinema',
    layoutId: 'talk_lounge',
    nameAr: 'سهرة السينما',
    nameEn: 'Cinema Spotlight',
    tagAr: 'مباشر · السجادة الذهبية',
    tagEn: 'LIVE · CINEMA NIGHT',
    defaultLowerThirdAr: 'جولة بين أبرز أفلام الموسم وقصص كواليس الإخراج',
    defaultLowerThirdEn: 'Season Premieres & Behind-the-Scenes Craft',
    defaultSubheadAr: 'سهرة السينما — NOUB Studio',
    defaultSubheadEn: 'NOUB Cinema Lounge',
    tickerAr: [
      'أفلام مهرجان السينما الدولي تشعل حماس الجمهور والنقاد هذا الأسبوع',
      'لقاءات حصرية مع مخرجين وصناع موسيقى تصويرية في سهرة الليلة',
      'أجمل سهرات الفن السابع حصرياً على شاشة NOUB Studio',
    ],
    tickerEn: [
      'International festival selections delight critics and audiences alike',
      'Exclusive conversations with directors and composers tonight',
      'Premier cinema storytelling exclusively on NOUB Studio',
    ],
    accentHex: '#E11D48',
    accentSecondaryHex: '#FBBF24',
    bgDarkHex: '#1E0810',
    bgMidHex: '#461224',
    deskLedHex: '#FB7185',
    keyLightHex: '#FFF1E6',
    fillLightHex: '#FECDD3',
    rimLightHex: '#FBBF24',
    ambientIntensity: 0.90,
    defaultAnchors: ['host_f06', 'host_f05'],
    sampleSegments: [
      {
        headlineAr: 'أبرز أفلام الموسم وأسرار الإخراج السينمائي',
        headlineEn: 'Top Season Films & Directing Craft',
        subheadAr: 'سهرة السينما',
        subheadEn: 'NOUB Cinema Lounge',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم في سهرة السينما من صالون NOUB Studio الدافئ!',
            textEn: 'Welcome to Cinema Spotlight from our warm NOUB lounge!',
            cameraShot: 'hero',
            cameraMotion: 'orbitSlow',
          },
          {
            speaker: 'B',
            textAr: 'هذا العام شهد تنوعاً مدهشاً في الصورة والإضاءة وسرد القصص الإنسانية.',
            textEn: 'This season brought remarkable diversity in lighting, framing, and storytelling.',
            cameraShot: 'hostB',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
  {
    id: 'documentary',
    layoutId: 'talk_lounge',
    nameAr: 'حوار وثائقي',
    nameEn: 'Deep Talk & Doc',
    tagAr: 'مباشر · حوار خاص',
    tagEn: 'LIVE · SPECIAL DIALOGUE',
    defaultLowerThirdAr: 'جلسة حوارية متعمقة حول التاريخ والحضارات وقصص النجاح',
    defaultLowerThirdEn: 'In-Depth Dialogue on History & Human Stories',
    defaultSubheadAr: 'حوار نوب — جلسة خاصة',
    defaultSubheadEn: 'NOUB Documentary Lounge',
    tickerAr: [
      'حلقة خاصة تستكشف رحلة الحضارات القديمة وأسرار العمارة الخالدة',
      'شهادات حية وقصص ملهمة لرواد الفكر والبحث العلمي',
      'الأرشيف الوثائقي الكامل حصرياً على شاشة NOUB Studio',
    ],
    tickerEn: [
      'Special edition explores ancient civilizations and enduring architecture',
      'Inspiring conversations with historians and researchers',
      'Full documentary archive streaming on NOUB Studio',
    ],
    accentHex: '#C8A97E',
    accentSecondaryHex: '#94A3B8',
    bgDarkHex: '#15120E',
    bgMidHex: '#332B21',
    deskLedHex: '#C8A97E',
    keyLightHex: '#FFECD2',
    fillLightHex: '#CBD5E1',
    rimLightHex: '#C8A97E',
    ambientIntensity: 0.92,
    defaultAnchors: ['host_m06', 'host_f04'],
    sampleSegments: [
      {
        headlineAr: 'حوار خاص: صفحات التاريخ ودروس الحاضر',
        headlineEn: 'Special Dialogue: Lessons from Living History',
        subheadAr: 'حوار نوب الوثائقي',
        subheadEn: 'NOUB Documentary Lounge',
        beats: [
          {
            speaker: 'A',
            textAr: 'أهلاً بكم في مساحة الهدوء والتأمل من برنامج حوار نوب.',
            textEn: 'Welcome to a calm space for reflection on NOUB Dialogue.',
            cameraShot: 'backWide',
            cameraMotion: 'zoomIn',
          },
          {
            speaker: 'B',
            textAr: 'قصص الحضارات والإنسان تظل دائماً الأكثر إلهاماً حين نرويها بعمق ووضوح.',
            textEn: 'Human stories endure longest when told with warmth, clarity, and grace.',
            cameraShot: 'twoShotTight',
            cameraMotion: 'smooth',
          },
        ],
      },
    ],
  },
];

export function getShowTheme(id: ShowThemeId): ShowTheme {
  return SHOW_THEMES.find((s) => s.id === id) ?? SHOW_THEMES[0];
}

export function getCameraShot(id: CameraShotId): CameraShotPreset {
  return CAMERA_SHOTS.find((c) => c.id === id) ?? CAMERA_SHOTS[0];
}

export function getCameraShotForSet(
  id: CameraShotId,
  setId: ActiveStudioSetId,
): CameraShotPreset {
  const base = getCameraShot(id);
  const seats = getStudioAnchorPlacements(setId);
  const ax = seats.A.position[0];
  const az = seats.A.position[2];
  const bx = seats.B.position[0];
  const bz = seats.B.position[2];
  const cx = seats.C.position[0];
  const cz = seats.C.position[2];
  const midX = (ax + bx) * 0.5;

  // Panel / 3rd Host medium framing works cleanly across all studio layouts (avoiding extreme close-up!)
  if (id === 'hostC') {
    return {
      id: 'hostC',
      labelAr: 'المقدم الثالث',
      labelEn: 'Panelist C Medium',
      position: [cx - 0.44, 1.32, cz + 1.48],
      target: [cx, 1.15, cz + 0.04],
      fov: 31,
    };
  }
  if (id === 'panelWide') {
    return {
      id: 'panelWide',
      labelAr: 'لقطة المائدة الثلاثية',
      labelEn: '3-Host Panel Wide',
      position: [0.24, 1.44, 3.42],
      target: [0.32, 0.98, 0.08],
      fov: 40,
    };
  }

  if (setId !== 'daylight_loft' && setId !== 'brand_demo_stage' && setId !== 'extended_stage') {
    return base;
  }

  if (setId === 'extended_stage') {
    switch (id) {
      case 'wide':
        return { ...base, position: [0, 1.56, 4.18], target: [0, 1.02, -0.12], fov: 44 };
      case 'twoShotTight':
        return { ...base, position: [midX, 1.36, 2.52], target: [midX, 1.08, -0.04], fov: 36 };
      case 'hostA':
        return { ...base, position: [ax + 0.18, 1.32, az + 1.54], target: [ax, 1.15, az + 0.04], fov: 30 };
      case 'hostB':
        return { ...base, position: [bx - 0.18, 1.32, bz + 1.54], target: [bx, 1.15, bz + 0.04], fov: 30 };
      case 'otsA':
        return { ...base, position: [ax - 0.52, 1.38, az + 1.42], target: [bx, 1.14, bz + 0.02], fov: 33 };
      case 'otsB':
        return { ...base, position: [bx + 0.52, 1.38, bz + 1.42], target: [ax, 1.14, az + 0.02], fov: 33 };
      case 'hero':
        return { ...base, position: [-2.18, 1.56, 3.08], target: [0.05, 0.98, -0.18], fov: 42 };
      case 'backWide':
        return { ...base, position: [2.15, 2.18, 3.72], target: [0, 0.95, -0.15], fov: 45 };
    }
  }

  if (setId === 'daylight_loft') {
    switch (id) {
      case 'wide':
        return { ...base, position: [0.16, 1.40, 3.24], target: [0.18, 0.98, 0.06], fov: 39 };
      case 'twoShotTight':
        return { ...base, position: [midX, 1.35, 2.34], target: [midX, 1.08, 0.06], fov: 35 };
      case 'hostA':
        return { ...base, position: [ax + 0.22, 1.32, az + 1.50], target: [ax, 1.15, az + 0.06], fov: 30 };
      case 'hostB':
        return { ...base, position: [bx - 0.26, 1.32, bz + 1.44], target: [bx, 1.15, bz + 0.06], fov: 30 };
      case 'otsA':
        return { ...base, position: [ax - 0.52, 1.36, az + 1.34], target: [bx, 1.14, bz + 0.04], fov: 32 };
      case 'otsB':
        return { ...base, position: [bx + 0.48, 1.36, bz + 1.34], target: [ax, 1.14, az + 0.04], fov: 32 };
      case 'hero':
        return { ...base, position: [-1.42, 1.44, 2.52], target: [0.22, 1.00, 0.06], fov: 37 };
      case 'backWide':
        return { ...base, position: [1.58, 1.94, 3.04], target: [0.14, 0.96, 0.04], fov: 40 };
    }
  }

  // brand_demo_stage: frame left 3D product hero pedestal + right curved podium
  switch (id) {
    case 'wide':
      return { ...base, position: [-0.26, 1.42, 3.42], target: [-0.22, 0.96, 0.06], fov: 40 };
    case 'twoShotTight':
      return { ...base, position: [midX - 0.08, 1.35, 2.28], target: [midX, 1.08, 0.06], fov: 34 };
    case 'hostA':
      return { ...base, position: [ax + 0.14, 1.32, az + 1.48], target: [ax, 1.15, az + 0.06], fov: 30 };
    case 'hostB':
      return { ...base, position: [bx - 0.22, 1.32, bz + 1.46], target: [bx, 1.15, bz + 0.06], fov: 30 };
    case 'otsA':
      return { ...base, position: [ax - 0.46, 1.36, az + 1.32], target: [bx, 1.14, bz + 0.04], fov: 32 };
    case 'otsB':
      return { ...base, position: [bx + 0.46, 1.36, bz + 1.32], target: [ax, 1.14, az + 0.04], fov: 32 };
    case 'hero':
      return { ...base, position: [-1.84, 1.36, 2.22], target: [-0.36, 0.96, 0.02], fov: 38 };
    case 'backWide':
      return { ...base, position: [1.62, 1.94, 3.12], target: [-0.24, 0.96, 0.04], fov: 41 };
  }
}
