import type {
  ActiveStudioSetId,
  AnchorSlotConfig,
  BroadcastOverlayState,
  BroadcastSegment,
  GraphicCue,
  ShowTheme,
  ShowThemeId,
  StudioConceptPreviewId,
  StudioDecorState,
} from '../types/studio';
import { createDefaultDecorState } from './decorCatalog';
import { cloneDecorState } from './decorPresets';
import { estimateSpeechDurationSec } from './lipSyncEngine';
import { compileProductionTimeline } from './productionEngine';
import { assetUrl } from '../utils/assetUrl';

export interface DemoProductionSpec {
  id: string;
  order: number;
  isCustom?: boolean;
  updatedAt?: string;
  titleAr: string;
  titleEn: string;
  categoryAr: string;
  categoryEn: string;
  summaryAr: string;
  summaryEn: string;
  studioLabelAr: string;
  studioLabelEn: string;
  showId: ShowThemeId;
  studioPreview: StudioConceptPreviewId;
  activeSetId: ActiveStudioSetId;
  decorState: StudioDecorState;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  slotC: AnchorSlotConfig | null;
  allowHeldProps: boolean;
  bgMusicAssetId: string;
  accentHex: string;
  overlay: BroadcastOverlayState;
  segments: BroadcastSegment[];
  graphicsCues: GraphicCue[];
  outroTitleAr: string;
  outroTitleEn: string;
}

export interface DemoDurationBreakdown {
  speechSec: number;
  pausesSec: number;
  breaksSec: number;
  totalSec: number;
  sceneCount: number;
}

export interface StoredDemoVideoMeta {
  demoId: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  savedAt: string;
}

export interface StoredDemoVideoRecord extends StoredDemoVideoMeta {
  blob: Blob;
}

function makeDecor(patch: Partial<StudioDecorState['swaps']>): StudioDecorState {
  const base = createDefaultDecorState();
  return {
    ...base,
    swaps: {
      ...base.swaps,
      ...patch,
    },
  };
}

/** Computes exact runtime breakdown (dialogue + pauses + animated ad/outro breaks) */
export function computeDemoDurationBreakdown(spec: DemoProductionSpec, speechRate = 1.0): DemoDurationBreakdown {
  let speechSec = 0;
  let pausesSec = 0;
  let breaksSec = 0;

  for (const seg of spec.segments) {
    for (const beat of seg.beats) {
      speechSec += beat.durationSecOverride ?? estimateSpeechDurationSec(beat.text, speechRate);
      pausesSec += (beat.pauseAfterMs ?? 0) / 1000;
      if (beat.breakAfter && beat.breakAfter !== 'none') {
        breaksSec += beat.breakDurationSec ?? 4.0;
      }
    }
  }

  return {
    speechSec: Number(speechSec.toFixed(1)),
    pausesSec: Number(pausesSec.toFixed(1)),
    breaksSec: Number(breaksSec.toFixed(1)),
    totalSec: Number((speechSec + pausesSec + breaksSec).toFixed(1)),
    sceneCount: spec.segments.length,
  };
}

/** Aligns timed cues to exact beat timestamps inside compileProductionTimeline */
function alignCuesToTimeline(
  segments: BroadcastSegment[],
  rawCues: Array<Omit<GraphicCue, 'startSec'> & { sceneIdx: number; offsetInSceneSec?: number }>,
): GraphicCue[] {
  const compiled = compileProductionTimeline(segments, 1.0);
  return rawCues.map((rc) => {
    const firstShot = compiled.shots.find((s) => s.segIdx === rc.sceneIdx);
    const baseStart = firstShot ? firstShot.startSec : 0;
    return {
      id: rc.id,
      title: rc.title,
      subtitle: rc.subtitle,
      badgeText: rc.badgeText,
      bullets: rc.bullets ? [...rc.bullets] : undefined,
      chartBars: rc.chartBars ? rc.chartBars.map((b) => ({ ...b })) : undefined,
      startSec: Number((baseStart + (rc.offsetInSceneSec ?? 0.6)).toFixed(2)),
      durationSec: rc.durationSec,
      position: rc.position,
      sceneId: segments[rc.sceneIdx]?.id,
      accentHex: rc.accentHex,
    };
  });
}

// -----------------------------------------------------------------------------
// VIDEO 1: Smart Transport Program — 3 Presenters, 8 Scenes, Infographic + 4B & Lambada Ads
// Editorial analysis only (explicitly balanced, zero fabricated parliamentary decisions)
// -----------------------------------------------------------------------------
const DEMO_1_SEGMENTS: BroadcastSegment[] = [
  {
    id: 'd1-seg-1',
    headline: 'مستقبل النقل الذكي وتوازن الحماية القانونية',
    subhead: 'تغطية تحليلية — NOUB Studio',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-1',
        speaker: 'A',
        text: 'أهلاً بكم مشاهدينا الكرام في هذه الحلقة الخاصة من NOUB Studio. نفتح اليوم ملفاً حيوياً يمس حياة الملايين يومياً: مستقبل النقل الذكي، وكيف نبني منظومة متوازنة تحفظ أمان الراكب وحقوق الكابتن.',
        cameraShot: 'panelWide',
        cameraMotion: 'zoomIn',
        midCutShot: 'hostA',
        pauseAfterMs: 320,
        durationSecOverride: 9.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd1-seg-2',
    headline: 'وجهة نظر متوازنة لحماية الركاب والكباتن',
    subhead: 'محور التنظيم العادل والشفافية',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-2',
        speaker: 'B',
        text: 'شكراً يوسف. الحديث عن تنظيم النقل الذكي لا يعني أبداً تقييد الابتكار، بل وضع قواعد شفافة تضمن للراكب رحلة موثوقة، وتوفر للكابتن بيئة عمل مستقرة ودخلاً عادلاً بعيداً عن العشوائية.',
        cameraShot: 'hostB',
        cameraMotion: 'smooth',
        midCutShot: 'otsB',
        pauseAfterMs: 320,
        durationSecOverride: 9.0,
        performanceMood: 'empathetic',
      },
    ],
  },
  {
    id: 'd1-seg-3',
    headline: 'الجوانب العملية: الامتثال والتحقق والأمان الذكي',
    subhead: 'قراءة تطبيقية مع المقدم الثالث',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-3',
        speaker: 'B',
        guestSlot: 'C',
        text: 'من الناحية العملية، نجاح أي تطبيق يبدأ من التحقق الدقيق من هوية السائق والمركبة، وتطبيق معايير السلامة الفنية، وتفعيل نظام استجابة فوري للبلاغات مع توثيق واضح لمسار كل رحلة.',
        cameraShot: 'hostC',
        cameraMotion: 'smooth',
        midCutShot: 'panelWide',
        pauseAfterMs: 340,
        durationSecOverride: 9.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd1-seg-4',
    headline: 'المحاور الخمسة لسلامة منظومة النقل الذكي',
    subhead: 'رسم بياني تفاعلي على الهواء',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-4',
        speaker: 'A',
        text: 'ونستعرض الآن على الشاشة الركائز الخمس التي يعتمد عليها التطوير المسؤول: سلامة الركاب أولاً، تأهيل الكباتن، التحقق الصارم من الهوية، تنظيم خطوط الرحلات، وتوظيف التكنولوجيا والرقابة اللحظية.',
        cameraShot: 'hostA',
        cameraMotion: 'smooth',
        midCutShot: 'twoShotTight',
        pauseAfterMs: 360,
        durationSecOverride: 11.0,
        performanceMood: 'energetic',
      },
    ],
  },
  {
    id: 'd1-seg-5',
    headline: 'نحو تنقل ذكي موثوق · فاصل إعلاني مع 4B',
    subhead: 'شراكة مع حلول النقل الحديثة',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-5',
        speaker: 'B',
        text: 'معايير السلامة والأمان أصبحت المحرك الأهم لاختيار المسافر اليوم. نتوقف لحظات مع هذا العرض الإعلاني لتطبيق فور بي للنقل الذكي، ثم نعود لمتابعة التحليل.',
        cameraShot: 'otsA',
        cameraMotion: 'smooth',
        pauseAfterMs: 320,
        durationSecOverride: 8.0,
        breakAfter: 'ad_4b',
        breakDurationSec: 12.0,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd1-seg-6',
    headline: 'العودة للاستوديو: الرقابة والتكلفة العادلة',
    subhead: 'تحليل ما بعد الفاصل مع كريم المنصور',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-6',
        speaker: 'B',
        guestSlot: 'C',
        text: 'أهلاً بكم مجدداً. عند النظر لمؤشرات الجودة، نجد أن الجمع بين الرقابة الذكية والشفافية في احتساب التعريفة يرفع ثقة المستهلك بنسبة تتجاوز ثمانية وثمانين بالمئة ويحد من الخلافات الميدانية.',
        cameraShot: 'panelWide',
        cameraMotion: 'zoomIn',
        midCutShot: 'hostC',
        pauseAfterMs: 320,
        durationSecOverride: 10.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd1-seg-7',
    headline: 'الجودة اليومية للمستهلك · فاصل مع أوشن فودز',
    subhead: 'رعاية منتجات لمبادا',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-7',
        speaker: 'A',
        text: 'بالضبط يا كريم، فالثقة تتعزز عندما يشعر المواطن باحترام وقته وجودة ما يحصل عليه في يومه. فاصل قصير مع منتجات لمبادا من أوشن فودز ونعود للختام.',
        cameraShot: 'hostA',
        cameraMotion: 'smooth',
        pauseAfterMs: 320,
        durationSecOverride: 8.0,
        breakAfter: 'ad_lambada',
        breakDurationSec: 12.0,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd1-seg-8',
    headline: 'خلاصة النقاش: تقنية مسؤولة بإدارة الإنسان',
    subhead: 'ختام حلقة النقل الذكي — NOUB Studio',
    scriptApproved: true,
    beats: [
      {
        id: 'd1-b-8',
        speaker: 'B',
        text: 'وفي الختام، يظل الإنسان هو صاحب القرار والمسؤولية في صياغة قواعد الطريق العادلة، بينما تمنحنا التكنولوجيا أدوات أكثر ذكاءً لحماية الجميع. شكراً لمتابعتكم والى لقاء قريب.',
        cameraShot: 'twoShotTight',
        cameraMotion: 'zoomOut',
        midCutShot: 'panelWide',
        pauseAfterMs: 350,
        durationSecOverride: 9.0,
        breakAfter: 'show_outro',
        breakDurationSec: 4.5,
        performanceMood: 'empathetic',
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// VIDEO 2: Technology Program — Tech Lab, 2 Fast-Paced Anchors, 7 Scenes
// -----------------------------------------------------------------------------
const DEMO_2_SEGMENTS: BroadcastSegment[] = [
  {
    id: 'd2-seg-1',
    headline: 'هل سيغير الذكاء الاصطناعي طريقة حياتنا وعملنا؟',
    subhead: 'مختبر المستقبل — NOUB Tech',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-1',
        speaker: 'A',
        text: 'مرحباً بكم في حلقة جديدة من مختبر المستقبل على شاشة NOUB Studio. سؤال اليوم يشغل كل قطاع: كيف يعيد الذكاء الاصطناعي تشكيل أدوات العمل اليومية، وأين يقف القرار البشري وسط هذا التحول؟',
        cameraShot: 'wide',
        cameraMotion: 'zoomIn',
        midCutShot: 'hostA',
        pauseAfterMs: 300,
        durationSecOverride: 10.0,
        performanceMood: 'energetic',
      },
    ],
  },
  {
    id: 'd2-seg-2',
    headline: 'التحول في الإنتاجية والإشراف البشري',
    subhead: 'مؤشرات الأداء وسرعة التنفيذ',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-2',
        speaker: 'B',
        text: 'الأرقام الميدانية توضح أن فرق العمل التي تستخدم الأدوات المساعدة في التنظيم والتحليل تختصر زمن الإعداد بشكل كبير، لكن الفارق الحقيقي يظل في دقة التوجيه البشري ومراجعة المخرجات.',
        cameraShot: 'hostB',
        cameraMotion: 'whipPan',
        midCutShot: 'otsB',
        pauseAfterMs: 300,
        durationSecOverride: 11.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd2-seg-3',
    headline: 'الوظائف الجديدة واقتصاد الإبداع الرقمي',
    subhead: 'من التنفيذ الروتيني إلى التصميم والابتكار',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-3',
        speaker: 'A',
        text: 'وهنا يتغير توصيف المهارات؛ لم يعد المطلوب تكرار المهام البسيطة، بل قيادة الأدوات، وفهم السياق، والربط بين حاجة الجمهور وجودة التنفيذ في الإعلام والتعليم والخدمات.',
        cameraShot: 'otsA',
        cameraMotion: 'smooth',
        midCutShot: 'hero',
        pauseAfterMs: 300,
        durationSecOverride: 11.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd2-seg-4',
    headline: 'الخوارزميات في خدمات المدن · فاصل مع 4B',
    subhead: 'تطبيقات واقعية في التنقل الذكي',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-4',
        speaker: 'B',
        text: 'أقرب مثال نعيشه يومياً هو تحسين مسارات الطرق وتقليل زمن الانتظار في النقل الذكي. ننتقل الآن لفاصل قصير مع تطبيق فور بي، ونعود لاستعراض المهارات المطلوبة.',
        cameraShot: 'twoShotTight',
        cameraMotion: 'smooth',
        pauseAfterMs: 300,
        durationSecOverride: 9.0,
        breakAfter: 'ad_4b',
        breakDurationSec: 11.5,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd2-seg-5',
    headline: 'أربع مهارات عملية للنجاح في عصر الذكاء المساعد',
    subhead: 'تحديث قدرات الفرق والمبدعين',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-5',
        speaker: 'A',
        text: 'أهلاً بكم من جديد. لبناء ميزة حقيقية في المرحلة المقبلة نركز على أربع مهارات: وضوح السؤال، التدقيق المرجعي للمعلومة، الحس الإبداعي البشري، والالتزام الكامل بخصوصية البيانات.',
        cameraShot: 'hostA',
        cameraMotion: 'zoomIn',
        midCutShot: 'twoShotTight',
        pauseAfterMs: 320,
        durationSecOverride: 11.0,
        performanceMood: 'energetic',
      },
    ],
  },
  {
    id: 'd2-seg-6',
    headline: 'ثقافة الابتكار والجودة · فاصل مع لمبادا',
    subhead: 'برعاية أوشن فودز',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-6',
        speaker: 'B',
        text: 'تلك المهارات هي ما يحول أي منصة تقنية من مجرد أداة إلى قيمة مضافة للإنسان. استراحة سريعة مع منتجات لمبادا من أوشن فودز، ثم الكلمة الختامية.',
        cameraShot: 'hostB',
        cameraMotion: 'smooth',
        pauseAfterMs: 300,
        durationSecOverride: 9.0,
        breakAfter: 'ad_lambada',
        breakDurationSec: 11.5,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd2-seg-7',
    headline: 'الإنسان أولاً والتقنية أداة تمكين',
    subhead: 'ختام مختبر المستقبل — NOUB Studio',
    scriptApproved: true,
    beats: [
      {
        id: 'd2-b-7',
        speaker: 'A',
        text: 'في نهاية جولتنا اليوم، المستقبل لا يصنعه الذكاء الآلي بمفرده، بل يصنعه إنسان يمتلك الرؤية والشغف، وتسانده أدوات ذكية منظمة. نشكر لكم طيب المتابعة.',
        cameraShot: 'twoShotTight',
        cameraMotion: 'zoomOut',
        midCutShot: 'wide',
        pauseAfterMs: 320,
        durationSecOverride: 11.0,
        breakAfter: 'show_outro',
        breakDurationSec: 4.5,
        performanceMood: 'engaged',
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// VIDEO 3: Economic / Social Program — Daylight Loft, Consumer Digital Economy
// -----------------------------------------------------------------------------
const DEMO_3_SEGMENTS: BroadcastSegment[] = [
  {
    id: 'd3-seg-1',
    headline: 'كيف تتغير حياة المستهلك في عصر الاقتصاد الرقمي؟',
    subhead: 'رؤية اقتصادية — استوديو التحرير النهاري',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-1',
        speaker: 'A',
        text: 'أهلاً بكم مشاهدينا الأعزاء في لقاء اقتصادي واجتماعي هادئ من NOUB Studio. نرصد اليوم كيف تبدلت قرارات الأسرة والمستهلك اليومي مع انتشار التجارة والخدمات الرقمية في الأسواق العربية.',
        cameraShot: 'wide',
        cameraMotion: 'orbitSlow',
        midCutShot: 'hostA',
        pauseAfterMs: 320,
        durationSecOverride: 10.0,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd3-seg-2',
    headline: 'عادات الشراء والمقارنة اللحظية للأسعار',
    subhead: 'قراءة في مؤشرات سلوك المستهلك',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-2',
        speaker: 'B',
        text: 'تحول المستهلك اليوم إلى باحث سريع؛ قبل الشراء يقارن الجودة والسعر وتجارب الآخرين خلال دقائق، مع ارتفاع واضح في الاعتماد على وسائل الدفع الرقمية ومتابعة الفواتير الإلكترونية.',
        cameraShot: 'hostB',
        cameraMotion: 'smooth',
        midCutShot: 'otsA',
        pauseAfterMs: 320,
        durationSecOverride: 11.5,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd3-seg-3',
    headline: 'تحدي الثقة ووضوح التكلفة الحقيقية',
    subhead: 'التوازن بين الراحة وحماية الميزانية',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-3',
        speaker: 'A',
        text: 'هذا الانفتاح جلب سهولة كبيرة، لكنه طرح أيضاً تحدي الحفاظ على ميزانية الأسرة؛ إذ يبحث المشتري الآن عن منصات صادقة تكشف السعر النهائي بوضوح دون رسوم خفية أو مبالغات تسويقية.',
        cameraShot: 'otsB',
        cameraMotion: 'smooth',
        midCutShot: 'twoShotTight',
        pauseAfterMs: 300,
        durationSecOverride: 10.5,
        performanceMood: 'empathetic',
      },
    ],
  },
  {
    id: 'd3-seg-4',
    headline: 'اقتصاديات التنقل اليومي · فاصل مع 4B',
    subhead: 'إدارة مصاريف المواصلات بذكاء',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-4',
        speaker: 'B',
        text: 'وينطبق الأمر ذاته على مصاريف المواصلات اليومية التي تشكل بنداً أساسياً للأسرة. نتوقف مع فاصل سريع من راعينا تطبيق فور بي للنقل الذكي، ونعود لاستكمال القراءة.',
        cameraShot: 'hostB',
        cameraMotion: 'smooth',
        pauseAfterMs: 320,
        durationSecOverride: 9.5,
        breakAfter: 'ad_4b',
        breakDurationSec: 11.5,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd3-seg-5',
    headline: 'الفرصة أمام العلامات المحلية وسلاسل القيمة',
    subhead: 'كيف تكسب الشركات ثقة المستهلك الواعي؟',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-5',
        speaker: 'A',
        text: 'عدنا إليكم. البيانات تشير إلى أن العلامات الوطنية القادرة على تقديم منتج متقن بسعر منضبط وسرعة استجابة، تنجح في بناء ولاء طويل الأمد أمام المنافسة الواسعة في السوق الرقمي.',
        cameraShot: 'backWide',
        cameraMotion: 'zoomIn',
        midCutShot: 'hostA',
        pauseAfterMs: 320,
        durationSecOverride: 11.0,
        performanceMood: 'engaged',
      },
    ],
  },
  {
    id: 'd3-seg-6',
    headline: 'اختيارات الأسرة اليومية · فاصل مع لمبادا',
    subhead: 'برعاية أوشن فودز',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-6',
        speaker: 'B',
        text: 'والمنتجات الغذائية الوطنية ذات الجودة الثابتة نموذج حي لهذا النجاح اليومي. فاصل قصير مع منتجات لمبادا من أوشن فودز، وبعده الخلاصة الختامية.',
        cameraShot: 'hostB',
        cameraMotion: 'smooth',
        pauseAfterMs: 300,
        durationSecOverride: 9.0,
        breakAfter: 'ad_lambada',
        breakDurationSec: 11.5,
        performanceMood: 'calm',
      },
    ],
  },
  {
    id: 'd3-seg-7',
    headline: 'وعي المستهلك هو البوصلة في السوق الرقمي',
    subhead: 'ختام الرؤية الاقتصادية — NOUB Studio',
    scriptApproved: true,
    beats: [
      {
        id: 'd3-b-7',
        speaker: 'A',
        text: 'ختاماً، يبقى وعي المستهلك وقدرته على المقارنة والتخطيط هما الضمانة الحقيقية لاقتصاد رقمي صحي وعادل للجميع. شكراً لمتابعتكم هذه الحلقة من NOUB Studio.',
        cameraShot: 'twoShotTight',
        cameraMotion: 'zoomOut',
        midCutShot: 'wide',
        pauseAfterMs: 320,
        durationSecOverride: 10.5,
        breakAfter: 'show_outro',
        breakDurationSec: 4.5,
        performanceMood: 'empathetic',
      },
    ],
  },
];

export const DEMO_PRODUCTIONS: DemoProductionSpec[] = [
  {
    id: 'demo_transport',
    order: 1,
    titleAr: 'مستقبل النقل الذكي وحماية الركاب والكباتن',
    titleEn: 'Future of Smart Transport & Rider/Captain Protection',
    categoryAr: 'حوار تحليلي · 3 مقدمين · استوديو أخبار',
    categoryEn: 'Panel Debate · 3 Hosts · News Desk',
    summaryAr:
      'حلقة من 8 مشاهد متكاملة في استوديو الأخبار الرئيسي بمشاركة 3 مقدمين، تتضمن رسماً بيانياً تفاعلياً من 5 نقاط وإعلاني 4B ولمبادا وخاتمة احترافية (بدون أوراق أو أقلام يدوية).',
    summaryEn:
      '8-scene newsroom panel with 3 hosts, a 5-point animated infographic cue, 4B & Lambada commercials, and show outro.',
    studioLabelAr: 'استوديو الأخبار المنحني (إضاءة تجارية زرقاء داكنة)',
    studioLabelEn: 'Curved Newsroom (Midnight Cobalt Commercial)',
    showId: 'breaking',
    studioPreview: 'none',
    activeSetId: 'curved_news',
    decorState: makeDecor({
      wallTone: 'midnight_cobalt',
      lightingMood: 'crisp_commercial',
      deskFinish: 'smoked_glass',
      chairStyle: 'executive_dark',
      floorFinish: 'slate_graphite',
    }),
    slotA: { personaId: 'host_m04', smileLevel: 0.45 },
    slotB: { personaId: 'host_f01', smileLevel: 0.54 },
    slotC: { personaId: 'host_m01', smileLevel: 0.46 },
    allowHeldProps: false,
    bgMusicAssetId: 'noub_calm_knowledge_bed',
    accentHex: '#38BDF8',
    overlay: {
      showLowerThird: true,
      lowerThirdTitle: 'مستقبل النقل الذكي وتوازن الحماية القانونية',
      lowerThirdSubtitle: 'حوار خاص — NOUB Studio',
      showTicker: true,
      tickerText:
        'تغطية تحليلية حول مستقبل النقل الذكي وتوازن حقوق الركاب والكباتن   •   ركائز السلامة: تأهيل الكباتن، التحقق من الهوية، والرقابة التقنية   •   برعاية فور بي 4B وأوشن فودز لمبادا',
      showChannelBug: true,
      liveBadge: true,
      showSponsor: true,
      sponsorLabelAr: 'فور بي لنقل الركاب الذكي',
      sponsorLabelEn: '4B Smart Passenger Transport',
      sponsorTaglineAr: 'رحلتك أسرع وأكثر أماناً',
      sponsorTaglineEn: 'Safe, smart & seamless rides',
      sponsorLogoUrl: assetUrl('assets/aistudio/4B_2b153a4a.png'),
      sponsorRotationMode: 'auto',
    },
    segments: DEMO_1_SEGMENTS,
    graphicsCues: alignCuesToTimeline(DEMO_1_SEGMENTS, [
      {
        id: 'd1-cue-pillars',
        sceneIdx: 3,
        offsetInSceneSec: 0.5,
        durationSec: 9.8,
        position: 'top_end',
        badgeText: 'إنفوجرافيك تحليلي',
        title: 'الركائز الخمس لتنظيم النقل الذكي',
        subtitle: 'إطار متوازن للسلامة والشفافية',
        bullets: [
          'سلامة الركاب',
          'تأهيل الكباتن',
          'التحقق من الهوية',
          'تنظيم الرحلات',
          'التكنولوجيا والرقابة',
        ],
        accentHex: '#38BDF8',
      },
      {
        id: 'd1-cue-trust',
        sceneIdx: 5,
        offsetInSceneSec: 0.6,
        durationSec: 8.6,
        position: 'top_end',
        badgeText: 'مؤشر الجودة',
        title: 'أثر الحوكمة التقنية على ثقة الرحلات',
        subtitle: 'تقديرات استرشادية للنقاش التحليلي',
        chartBars: [
          { label: 'التحقق اللحظي من الهوية', valuePct: 94, colorHex: '#38BDF8' },
          { label: 'الالتزام بمعايير السلامة', valuePct: 91, colorHex: '#22C55E' },
          { label: 'وضوح التعريفة وثقة الراكب', valuePct: 88, colorHex: '#F59E0B' },
        ],
        accentHex: '#38BDF8',
      },
    ]),
    outroTitleAr: 'شكراً لمتابعتكم حلقة: مستقبل النقل الذكي وحماية الركاب والكباتن',
    outroTitleEn: 'Thank you for watching: Future of Smart Transport',
  },
  {
    id: 'demo_tech',
    order: 2,
    titleAr: 'هل سيغير الذكاء الاصطناعي طريقة حياتنا وعملنا؟',
    titleEn: 'Will AI Transform How We Live & Work?',
    categoryAr: 'برنامج تقني سريع الإيقاع · 7 مشاهد',
    categoryEn: 'Fast-Paced Tech Show · 7 Scenes',
    summaryAr:
      'إنتاج تقني في منصة المستقبل (Tech Lab) بإيقاع سريع وقطع كاميرا متنوع، يضم رسوماً بيانية لمؤشرات الإنتاجية والمهارات، مع دمج إعلاني 4B ولمبادا وخاتمة حديثة.',
    summaryEn:
      'Fast-cut Tech Lab production with productivity & skill charts, 4B and Lambada animated ads, and clean outro.',
    studioLabelAr: 'منصة التقنية والمستقبل (إضاءة مسائية درامية)',
    studioLabelEn: 'Futuristic Tech Lab (Evening Dramatic)',
    showId: 'tech',
    studioPreview: 'none',
    activeSetId: 'tech_lab',
    decorState: makeDecor({
      wallTone: 'deep_teal',
      lightingMood: 'evening_dramatic',
      deskFinish: 'marble_white',
      chairStyle: 'emerald_armchair',
      floorFinish: 'dark_espresso',
    }),
    slotA: { personaId: 'host_m05', smileLevel: 0.50 },
    slotB: { personaId: 'host_f03', smileLevel: 0.55 },
    slotC: null,
    allowHeldProps: false,
    bgMusicAssetId: 'noub_tech_pulse_bed',
    accentHex: '#06B6D4',
    overlay: {
      showLowerThird: true,
      lowerThirdTitle: 'هل سيغير الذكاء الاصطناعي طريقة حياتنا وعملنا؟',
      lowerThirdSubtitle: 'مختبر المستقبل — NOUB Studio',
      showTicker: true,
      tickerText:
        'مختبر المستقبل: التقنية تضاعف السرعة والإنسان يملك القيادة والقرار الإبداعي   •   أربع مهارات أساسية لعصر الأدوات المساعدة   •   برعاية 4B ولمبادا',
      showChannelBug: true,
      liveBadge: true,
      showSponsor: true,
      sponsorLabelAr: 'فور بي لنقل الركاب الذكي',
      sponsorLabelEn: '4B Smart Passenger Transport',
      sponsorTaglineAr: 'توجيه ذكي يقلص زمن الانتظار',
      sponsorTaglineEn: 'Smart routing & instant dispatch',
      sponsorLogoUrl: assetUrl('assets/aistudio/4B_2b153a4a.png'),
      sponsorRotationMode: 'auto',
    },
    segments: DEMO_2_SEGMENTS,
    graphicsCues: alignCuesToTimeline(DEMO_2_SEGMENTS, [
      {
        id: 'd2-cue-adoption',
        sceneIdx: 1,
        offsetInSceneSec: 0.5,
        durationSec: 9.8,
        position: 'top_end',
        badgeText: 'تحليل تقني',
        title: 'أثر الأدوات المساعدة على دورة الإنتاج',
        subtitle: 'نسب استرشادية لتوزيع الوقت والكفاءة',
        chartBars: [
          { label: 'تسريع الإعداد والتنظيم', valuePct: 82, colorHex: '#06B6D4' },
          { label: 'فرز وتحليل البيانات', valuePct: 76, colorHex: '#818CF8' },
          { label: 'اعتماد القرار البشري', valuePct: 100, colorHex: '#10B981' },
        ],
        accentHex: '#06B6D4',
      },
      {
        id: 'd2-cue-skills',
        sceneIdx: 4,
        offsetInSceneSec: 0.5,
        durationSec: 9.8,
        position: 'top_end',
        badgeText: 'خارطة مهارات',
        title: 'المهارات الأربعة لقيادة أدوات المستقبل',
        subtitle: 'الإنسان في مركز العملية الإنتاجية',
        bullets: [
          'صياغة الأهداف والأسئلة الدقيقة',
          'التدقيق المرجعي والمراجعة التحريرية',
          'الذائقة الإبداعية والإخراج البشري',
          'حماية الخصوصية وأمن البيانات',
        ],
        accentHex: '#06B6D4',
      },
    ]),
    outroTitleAr: 'مختبر المستقبل · الإنسان يقود والتقنية تساعد',
    outroTitleEn: 'Tech Future Lab · Human-led. Intelligence-assisted.',
  },
  {
    id: 'demo_economy',
    order: 3,
    titleAr: 'كيف تتغير حياة المستهلك في عصر الاقتصاد الرقمي؟',
    titleEn: 'How Consumer Life Evolves in the Digital Economy',
    categoryAr: 'برنامج اقتصادي واجتماعي نهاري · 7 مشاهد',
    categoryEn: 'Daylight Economic & Social Show · 7 Scenes',
    summaryAr:
      'إنتاج تحليلي هادئ في استوديو التحرير النهاري (Daylight Loft) بخامات خشبية وإضاءة طبيعية، يستعرض عادات الشراء والمؤشرات السعرية بمشاركة علامتي 4B ولمبادا.',
    summaryEn:
      'Calm Daylight Loft economic breakdown with warm oak & editorial lighting, consumer index bars, 4B & Lambada ads, and outro.',
    studioLabelAr: 'استوديو التحرير النهاري (إضاءة طبيعية وخامات دافئة)',
    studioLabelEn: 'Daylight Editorial Loft (Warm Oak & Sunlight)',
    showId: 'culture',
    studioPreview: 'daylight_loft',
    activeSetId: 'daylight_loft',
    decorState: makeDecor({
      wallTone: 'warm_sand',
      lightingMood: 'daylight_editorial',
      deskFinish: 'warm_oak',
      chairStyle: 'executive_camel',
      floorFinish: 'travertine',
    }),
    slotA: { personaId: 'host_m06', smileLevel: 0.46 },
    slotB: { personaId: 'host_f06', smileLevel: 0.56 },
    slotC: null,
    allowHeldProps: false,
    bgMusicAssetId: 'noub_story_tension_bed',
    accentHex: '#D97706',
    overlay: {
      showLowerThird: true,
      lowerThirdTitle: 'كيف تتغير حياة المستهلك في عصر الاقتصاد الرقمي؟',
      lowerThirdSubtitle: 'رؤية اقتصادية — استوديو التحرير النهاري',
      showTicker: true,
      tickerText:
        'الاقتصاد الرقمي وسلوك الأسرة: شفافية الأسعار والمقارنة الفورية تعيد تشكيل القرار الشرائي   •   نمو الثقة في العلامات الوطنية   •   برعاية 4B ولمبادا',
      showChannelBug: true,
      liveBadge: true,
      showSponsor: true,
      sponsorLabelAr: 'فور بي لنقل الركاب الذكي',
      sponsorLabelEn: '4B Smart Passenger Transport',
      sponsorTaglineAr: 'وضوح التعريفة قبل بدء الرحلة',
      sponsorTaglineEn: 'Clear fares before every ride',
      sponsorLogoUrl: assetUrl('assets/aistudio/4B_2b153a4a.png'),
      sponsorRotationMode: 'auto',
    },
    segments: DEMO_3_SEGMENTS,
    graphicsCues: alignCuesToTimeline(DEMO_3_SEGMENTS, [
      {
        id: 'd3-cue-habits',
        sceneIdx: 1,
        offsetInSceneSec: 0.5,
        durationSec: 10.2,
        position: 'top_end',
        badgeText: 'مؤشر المستهلك',
        title: 'تحولات عادات الشراء اليومية',
        subtitle: 'اتجاهات المقارنة والمدفوعات الرقمية',
        chartBars: [
          { label: 'مقارنة الأسعار قبل الشراء', valuePct: 79, colorHex: '#F59E0B' },
          { label: 'طلب الخدمات عبر التطبيقات', valuePct: 74, colorHex: '#38BDF8' },
          { label: 'الاعتماد على الدفع الرقمي', valuePct: 68, colorHex: '#10B981' },
        ],
        accentHex: '#F59E0B',
      },
      {
        id: 'd3-cue-value',
        sceneIdx: 4,
        offsetInSceneSec: 0.5,
        durationSec: 9.8,
        position: 'top_end',
        badgeText: 'معادلة الثقة',
        title: 'عوامل ولاء المستهلك للعلامات المحلية',
        subtitle: 'الجودة العادلة والشفافية',
        bullets: [
          'وضوح التكلفة النهائية دون رسوم خفية',
          'ثبات الجودة في السلع اليومية',
          'انضباط التوصيل وخدمة ما بعد البيع',
          'توازن السعر مع دخل الأسرة',
        ],
        accentHex: '#F59E0B',
      },
    ]),
    outroTitleAr: 'رؤية اقتصادية · وعي المستهلك يصنع الفارق',
    outroTitleEn: 'Economic View · Informed Consumers Shape Fair Markets',
  },
];

export function cloneDemoSpec(spec: DemoProductionSpec): DemoProductionSpec {
  return {
    ...spec,
    decorState: cloneDecorState(spec.decorState),
    slotA: { ...spec.slotA },
    slotB: { ...spec.slotB },
    slotC: spec.slotC ? { ...spec.slotC } : null,
    overlay: { ...spec.overlay },
    segments: spec.segments.map((s) => ({
      ...s,
      beats: s.beats.map((b) => ({ ...b })),
    })),
    graphicsCues: spec.graphicsCues.map((c) => ({
      ...c,
      bullets: c.bullets ? [...c.bullets] : undefined,
      chartBars: c.chartBars ? c.chartBars.map((bar) => ({ ...bar })) : undefined,
    })),
  };
}

const FINAL_PRODUCTIONS_STORAGE_KEY = 'noub_final_productions_v1';

export function loadFinalProductions(): DemoProductionSpec[] {
  const starter = DEMO_PRODUCTIONS.map(cloneDemoSpec);
  if (typeof localStorage === 'undefined') return starter;
  try {
    const raw = localStorage.getItem(FINAL_PRODUCTIONS_STORAGE_KEY);
    if (!raw) return starter;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return starter;
    const valid = parsed.filter(
      (item): item is DemoProductionSpec =>
        Boolean(item) &&
        typeof (item as DemoProductionSpec).id === 'string' &&
        Array.isArray((item as DemoProductionSpec).segments) &&
        Boolean((item as DemoProductionSpec).slotA) &&
        Boolean((item as DemoProductionSpec).slotB),
    );
    if (valid.length === 0) return starter;
    const byId = new Map(valid.map((p) => [p.id, p]));
    // Ensure canonical 3 starters are always present (preserving user edits) plus all custom works
    const merged: DemoProductionSpec[] = starter.map((s) =>
      byId.has(s.id) ? cloneDemoSpec(byId.get(s.id)!) : s,
    );
    const starterIds = new Set(starter.map((s) => s.id));
    for (const p of valid) {
      if (!starterIds.has(p.id)) {
        merged.push(cloneDemoSpec(p));
      }
    }
    return merged.map((p, idx) => ({ ...p, order: idx + 1 }));
  } catch {
    return starter;
  }
}

export function saveFinalProductions(list: DemoProductionSpec[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FINAL_PRODUCTIONS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota failure on config list
  }
}

export function resetStarterProductions(currentList: DemoProductionSpec[]): DemoProductionSpec[] {
  const starter = DEMO_PRODUCTIONS.map(cloneDemoSpec);
  const starterIds = new Set(starter.map((s) => s.id));
  const customOnly = currentList.filter((p) => !starterIds.has(p.id)).map(cloneDemoSpec);
  const merged = [...starter, ...customOnly].map((p, idx) => ({ ...p, order: idx + 1 }));
  saveFinalProductions(merged);
  return merged;
}

export function createProductionFromStudioSnapshot(input: {
  titleAr?: string;
  titleEn?: string;
  summaryAr?: string;
  summaryEn?: string;
  show: ShowTheme;
  studioPreview: StudioConceptPreviewId;
  activeSetId: ActiveStudioSetId;
  decorState: StudioDecorState;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  slotC: AnchorSlotConfig | null;
  allowHeldProps: boolean;
  bgMusicAssetId: string;
  overlay: BroadcastOverlayState;
  segments: BroadcastSegment[];
  graphicsCues: GraphicCue[];
  outroTitleAr?: string;
  outroTitleEn?: string;
  order?: number;
}): DemoProductionSpec {
  const cleanTitleAr =
    input.titleAr?.trim() ||
    input.overlay.lowerThirdTitle?.trim() ||
    input.segments[0]?.headline?.trim() ||
    input.show.nameAr;
  const cleanTitleEn =
    input.titleEn?.trim() ||
    input.overlay.lowerThirdTitle?.trim() ||
    input.show.nameEn;

  const setLabelAr =
    input.studioPreview === 'daylight_loft'
      ? 'استوديو التحرير النهاري'
      : input.studioPreview === 'brand_demo_stage'
        ? 'منصة المنتجات والإعلانات'
        : input.studioPreview === 'extended_stage'
          ? 'الاستوديو الممتد الواسع'
          : input.show.nameAr;
  const setLabelEn =
    input.studioPreview === 'daylight_loft'
      ? 'Daylight Editorial Loft'
      : input.studioPreview === 'brand_demo_stage'
        ? 'Brand & Demo Stage'
        : input.studioPreview === 'extended_stage'
          ? 'Extended Production Stage'
          : input.show.nameEn;

  return cloneDemoSpec({
    id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    order: input.order ?? 4,
    isCustom: true,
    updatedAt: new Date().toISOString(),
    titleAr: cleanTitleAr,
    titleEn: cleanTitleEn,
    categoryAr: `${input.segments.length} مشاهد · عمل استوديو خاص`,
    categoryEn: `${input.segments.length} Scenes · Custom Studio Show`,
    summaryAr:
      input.summaryAr?.trim() ||
      `عمل منتج داخل NOUB Studio يضم ${input.segments.length} مشاهد وحوارات قابلة للمعاينة والتعديل قبل التوليد.`,
    summaryEn:
      input.summaryEn?.trim() ||
      `Custom NOUB Studio production with ${input.segments.length} scenes ready for review and WebM export.`,
    studioLabelAr: setLabelAr,
    studioLabelEn: setLabelEn,
    showId: input.show.id,
    studioPreview: input.studioPreview,
    activeSetId: input.activeSetId,
    decorState: cloneDecorState(input.decorState),
    slotA: { ...input.slotA },
    slotB: { ...input.slotB },
    slotC: input.slotC ? { ...input.slotC } : null,
    allowHeldProps: input.allowHeldProps,
    bgMusicAssetId: input.bgMusicAssetId,
    accentHex: input.show.accentHex,
    overlay: { ...input.overlay },
    segments: input.segments,
    graphicsCues: input.graphicsCues,
    outroTitleAr: input.outroTitleAr ?? `شكراً لمتابعتكم: ${cleanTitleAr}`,
    outroTitleEn: input.outroTitleEn ?? `Thank you for watching: ${cleanTitleEn}`,
  });
}

// =============================================================================
// Local IndexedDB Video Vault so rendered WebM demos survive page reloads
// =============================================================================
const DEMO_IDB_NAME = 'noub_demo_videos_db';
const DEMO_IDB_VIDEOS = 'videos';
const DEMO_IDB_META = 'meta';

function openDemoVideosDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DEMO_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DEMO_IDB_VIDEOS)) {
        db.createObjectStore(DEMO_IDB_VIDEOS);
      }
      if (!db.objectStoreNames.contains(DEMO_IDB_META)) {
        db.createObjectStore(DEMO_IDB_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDemoVideoToVault(
  demoId: string,
  blob: Blob,
  mimeType: string,
  durationSec: number,
): Promise<StoredDemoVideoMeta | null> {
  if (typeof indexedDB === 'undefined') return null;
  const meta: StoredDemoVideoMeta = {
    demoId,
    mimeType,
    durationSec: Number(durationSec.toFixed(1)),
    sizeBytes: blob.size,
    savedAt: new Date().toISOString(),
  };
  const db = await openDemoVideosDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DEMO_IDB_VIDEOS, DEMO_IDB_META], 'readwrite');
    tx.objectStore(DEMO_IDB_VIDEOS).put(blob, demoId);
    tx.objectStore(DEMO_IDB_META).put(meta, demoId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return meta;
}

export async function loadDemoVideoFromVault(demoId: string): Promise<StoredDemoVideoRecord | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDemoVideosDb();
    return await new Promise<StoredDemoVideoRecord | null>((resolve, reject) => {
      const tx = db.transaction([DEMO_IDB_VIDEOS, DEMO_IDB_META], 'readonly');
      const vReq = tx.objectStore(DEMO_IDB_VIDEOS).get(demoId);
      const mReq = tx.objectStore(DEMO_IDB_META).get(demoId);
      tx.oncomplete = () => {
        const blob = vReq.result as Blob | undefined;
        const meta = mReq.result as StoredDemoVideoMeta | undefined;
        if (!blob || !meta) resolve(null);
        else resolve({ ...meta, blob });
      };
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return null;
  }
}

export async function listDemoVideosMetaFromVault(): Promise<Record<string, StoredDemoVideoMeta>> {
  if (typeof indexedDB === 'undefined') return {};
  try {
    const db = await openDemoVideosDb();
    return await new Promise<Record<string, StoredDemoVideoMeta>>((resolve, reject) => {
      const tx = db.transaction(DEMO_IDB_META, 'readonly');
      const req = tx.objectStore(DEMO_IDB_META).getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredDemoVideoMeta[]) || [];
        const map: Record<string, StoredDemoVideoMeta> = {};
        for (const item of items) {
          if (item?.demoId) map[item.demoId] = item;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function deleteDemoVideoFromVault(demoId: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDemoVideosDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([DEMO_IDB_VIDEOS, DEMO_IDB_META], 'readwrite');
      tx.objectStore(DEMO_IDB_VIDEOS).delete(demoId);
      tx.objectStore(DEMO_IDB_META).delete(demoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup failure
  }
}

export async function estimateDemoStorageQuota(): Promise<{
  supported: boolean;
  usedMb: number;
  quotaMb: number;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { supported: false, usedMb: 0, quotaMb: 0 };
  }
  try {
    const est = await navigator.storage.estimate();
    const usedMb = Number((((est.usage ?? 0) / (1024 * 1024))).toFixed(1));
    const quotaMb = Number((((est.quota ?? 0) / (1024 * 1024))).toFixed(0));
    return { supported: true, usedMb, quotaMb };
  } catch {
    return { supported: false, usedMb: 0, quotaMb: 0 };
  }
}
