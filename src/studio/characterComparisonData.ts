import type { CharacterCandidateId, CharacterCandidateReport, ComparisonCameraFocus } from '../types/studio';

export const COMPARISON_SLOT_X: Record<CharacterCandidateId, number> = {
  baseline_rocketbox: -0.92,
  enhanced_rocketbox: 0.0,
  rpm_stylized_pro: 0.92,
};

export interface ComparisonCameraPreset {
  focus: ComparisonCameraFocus;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export function getComparisonCameraPreset(focus: ComparisonCameraFocus): ComparisonCameraPreset {
  if (focus === 'all') {
    return {
      focus: 'all',
      position: [0, 1.32, 2.96],
      target: [0, 1.12, 0.02],
      fov: 36,
    };
  }
  const x = COMPARISON_SLOT_X[focus];
  return {
    focus,
    position: [x, 1.26, 1.38],
    target: [x, 1.19, 0.04],
    fov: 28,
  };
}

export const CHARACTER_CANDIDATE_REPORTS: CharacterCandidateReport[] = [
  {
    id: 'baseline_rocketbox',
    titleAr: '1) Rocketbox الحالي (Baseline)',
    titleEn: '1) Current Rocketbox (Baseline)',
    pipelineLabel: 'Microsoft Rocketbox · Standard GLB',
    licenseLabelAr: 'MIT (آمن للاستخدام التجاري الكامل)',
    licenseLabelEn: 'MIT License (Full Commercial Safe)',
    commercialSafe: true,
    fileSizeMb: 6.6,
    triangles: 8966,
    meshCount: 3,
    boneCount: 81,
    morphCount: 175,
    highlightsAr: [
      'متوفر 12 شخصية رسمية بالبدلات + 175 Morph + متوافق مع 60 إيماءة حالية',
      'أداء سريع وخفيف (8.9K مثلث / 3 Draw Calls)',
    ],
    highlightsEn: [
      '12 tailored business anchors + 175 blendshapes + 60 studio gestures ready',
      'Ultra-light runtime budget (8.9K tris / 3 meshes)',
    ],
    tradeoffsAr: 'خامة الجلد MeshStandard مسطحة، العيون ثابتة بدون حركة بؤبؤ، الكتف والرسغ مقيدان.',
    tradeoffsEn: 'Flat MeshStandard skin, static eye bones, locked clavicles & wrists.',
  },
  {
    id: 'enhanced_rocketbox',
    titleAr: '2) Rocketbox مطوّر (Skin PBR + Eye/Wrist Rig)',
    titleEn: '2) Enhanced Rocketbox (PBR + Eye/Wrist Rig)',
    pipelineLabel: 'Rocketbox Upgraded Shader & Micro-Rig',
    licenseLabelAr: 'MIT (آمن تجارياً 100% — ترقية مجانية)',
    licenseLabelEn: 'MIT License (100% Commercial Safe)',
    commercialSafe: true,
    fileSizeMb: 6.6,
    triangles: 8966,
    meshCount: 3,
    boneCount: 81,
    morphCount: 175,
    highlightsAr: [
      'خامة جلد MeshPhysical (Sheen دافئ + Clearcoat خفيف للعين) بدون أي حمل إضافي',
      'تفعيل عظام العيون LEye/REye + الكتف Clavicle + مرونة الرسغ والحواجب التعبيرية',
    ],
    highlightsEn: [
      'MeshPhysical warm skin sheen + glossy eye specular at near-zero overhead',
      'Unlocked LEye/REye gaze bones, Clavicle breathing, wrist flex & layered brows',
    ],
    tradeoffsAr: 'شبكة الوجه الأساسية تظل منخفضة الكثافة نسبياً في اللقطات القريبة جداً (Close-Up).',
    tradeoffsEn: 'Underlying facial polygon density remains mid-poly in extreme close-ups.',
  },
  {
    id: 'rpm_stylized_pro',
    titleAr: '3) Ready Player Me (Stylized-Pro)',
    titleEn: '3) Ready Player Me (Stylized-Pro)',
    pipelineLabel: 'RPM Mixamo Rig + ARKit/Oculus 72 Morphs',
    licenseLabelAr: 'نموذج عينة CC BY-NC 4.0 (يلزم تحقق ترخيص تجاري)',
    licenseLabelEn: 'Sample CC BY-NC 4.0 (Commercial TOS Review Req.)',
    commercialSafe: false,
    fileSizeMb: 4.6,
    triangles: 13317,
    meshCount: 10,
    boneCount: 65,
    morphCount: 72,
    highlightsAr: [
      'كرات عيون مستقلة لامعة + شعر وأسنان ونظارة منفصلة (أعلى واقعية بصرية في Close-Up)',
      'حجم أصغر (4.6MB) و 72 تعبير ARKit + Oculus متكاملة',
    ],
    highlightsEn: [
      'Dedicated glossy eyeball meshes, layered hair, teeth & eyewear (sharpest close-ups)',
      'Compact 4.6MB payload with 72 ARKit + Oculus visemes & micro-expressions',
    ],
    tradeoffsAr: 'طابع Stylized أكثر من الواقعي، ملفات عينة TalkingHead غير تجارية، ويتطلب إعادة ضبط كل الإيماءات لعظام Mixamo.',
    tradeoffsEn: 'Stylized aesthetic; TalkingHead sample is CC BY-NC 4.0; requires retargeting studio gestures.',
  },
];

export interface PipelineBenchmarkNote {
  name: string;
  licenseAr: string;
  licenseEn: string;
  sizeNote: string;
  verdictAr: string;
  verdictEn: string;
}

export const OTHER_EVALUATED_PIPELINES: PipelineBenchmarkNote[] = [
  {
    name: 'MakeHuman / MPFB2',
    licenseAr: 'CC0 — مجاني وتجاري 100%',
    licenseEn: 'CC0 — 100% Commercial Safe',
    sizeNote: '~36.8 MB raw GLB',
    verdictAr: 'ثقيل جداً في التحميل المباشر بدون ضغط Meshopt/Draco وتصدير مخصص عبر Blender.',
    verdictEn: 'Too heavy for browser load without Blender pipeline + Draco/Meshopt compression.',
  },
  {
    name: 'Avaturn / VRoid Studio',
    licenseAr: 'تجاري وفق حدود الباقة / VRoid Hub TOS',
    licenseEn: 'Tier-gated Commercial / VRoid TOS',
    sizeNote: '6–14 MB GLB/VRM',
    verdictAr: 'Avaturn واقعي من الصور لكن مقيد باشتراك تجاري؛ VRoid أنمي/كارتوني لا يناسب قنوات الأخبار.',
    verdictEn: 'Avaturn photoreal requires commercial plan; VRoid is anime-styled (unfit for broadcast).',
  },
];
