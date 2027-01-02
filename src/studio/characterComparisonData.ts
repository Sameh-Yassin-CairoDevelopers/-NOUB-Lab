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
    titleAr: '3) المذيع الواقعي المعتمد (Business Presenter Pro)',
    titleEn: '3) Commercial Business Presenter Pro (PBR Eyeballs & Teeth)',
    pipelineLabel: 'VALID Broadcast Rig · 65 Blendshapes · Dual Corneas',
    licenseLabelAr: 'MIT / CC BY 4.0 (آمن تجارياً 100% ومجاني بدون رسوم سحابية)',
    licenseLabelEn: 'MIT / CC BY 4.0 (100% Commercial Safe & Free)',
    commercialSafe: true,
    fileSizeMb: 1.89,
    triangles: 41700,
    meshCount: 8,
    boneCount: 75,
    morphCount: 65,
    highlightsAr: [
      'عيون وقرنية مستقلة بلمعان PBR زجاجي وانعكاسات بؤبؤ طبيعية',
      'أسنان ولسان منفصلان بالكامل مع 65 حركة شفاه وعضلات تعبيرية',
      'حجم رشيق (1.89MB بضغط Meshopt) وكثافة مضلعات عالية في اللقطات القريبة',
    ],
    highlightsEn: [
      'Dedicated cornea/eyeball meshes with specular reflections and gaze tracking',
      'Separate teeth and tongue with 65 facial blendshapes and ARKit visemes',
      'Compact 1.89MB payload (Meshopt compressed) with high polygon density in close-ups',
    ],
    tradeoffsAr: 'تتطلب معالجة خامات PBR Physical، مع أداء سلس 60 إطاراً في الثانية على الويب.',
    tradeoffsEn: 'Utilizes MeshPhysicalMaterial PBR pipeline, delivering smooth 60fps on modern WebGL.',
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
    name: 'Microsoft Rocketbox + PBR/Rig Upgrade (المعتمد)',
    licenseAr: 'MIT — تجاري 100% ومجاني بدون قيود',
    licenseEn: 'MIT — 100% Commercial & Redistribution Safe',
    sizeNote: '6.6 MB GLB · 175 Morphs',
    verdictAr: 'الخيار الجاهز الآمن تجارياً حالياً: 12 مذيعاً بالبدلات مع ترقية خامات الجلد والعيون وحركة الأكتاف والرسغين.',
    verdictEn: 'Best ready-to-ship commercial baseline: 12 tailored anchors upgraded with skin sheen, eye gaze, clavicles & wrists.',
  },
  {
    name: 'MakeHuman / MPFB2 (أقوى بديل مفتوح المصدر لاحقاً)',
    licenseAr: 'CC0 (ملكية عامة) — تجاري 100% بدون أي رسوم',
    licenseEn: 'CC0 Public Domain — 100% Commercial Free',
    sizeNote: '~36.8 MB خام -> 5–8 MB بعد ضغط Meshopt/Draco',
    verdictAr: 'يسمح ببناء شخصيات واقعية بملابس رسمية وتصدير ARKit/Visemes من Blender، ويحتاج مسار ضغط Meshopt لتقليل الحجم للويب.',
    verdictEn: 'Allows custom photorealistic anchors with ARKit/Visemes from Blender once compressed via gltf-transform/Meshopt.',
  },
  {
    name: 'Adobe Mixamo',
    licenseAr: 'تجاري داخل التطبيقات المجمّعة (يمنع نشر الملفات الخام على GitHub عام)',
    licenseEn: 'Commercial in compiled apps (raw source redistribution banned)',
    sizeNote: 'بدون ARKit Blendshapes افتراضياً',
    verdictAr: 'مناسب لتوليد حركات جسم إضافية، لكنه يفتقد تعبيرات الوجه ولا يسمح بتوزيع ملفات الشخصية الخام في مستودع عام.',
    verdictEn: 'Great for extra body animations, but lacks built-in facial blendshapes and forbids redistributing raw files publicly.',
  },
  {
    name: 'Avaturn Pro API',
    licenseAr: 'ترخيص تجاري مدفوع (~$800/شهرياً)',
    licenseEn: 'Paid Commercial Tier (~$800/mo Pro)',
    sizeNote: '6–12 MB GLB + ARKit',
    verdictAr: 'واقعية ممتازة وتوافق مباشر مع ARKit/Three.js، ومناسب مستقبلاً إذا رُصدت ميزانية لتوليد شخصيات خاصة بالعملاء.',
    verdictEn: 'High photorealism + native ARKit GLB for Three.js if commercial API budget is allocated in future phases.',
  },
];

