import type { CreditSummary, OperationCostDef } from '../types/studio';

/**
 * Shared credit policy catalog & validation helpers.
 * Mirrors supabase/schema.sql `operation_costs` seed data.
 *
 * IMPORTANT SECURITY NOTE:
 * - Client-side helpers here are strictly for DISPLAY & UX preview.
 * - Real credit deduction/reservation/settlement ALWAYS executes inside
 *   DB-authoritative SECURITY DEFINER RPCs on Supabase with row locks & idempotency.
 */

export const DEFAULT_TRIAL_CREDITS = 10_000;
export const DEFAULT_LOW_BALANCE_THRESHOLD = 1_000;

export const DEFAULT_OPERATION_COSTS: OperationCostDef[] = [
  {
    operationKey: 'studio_browse',
    category: 'local_free',
    labelAr: 'تصفح الاستوديوهات محلياً',
    labelEn: 'Browse Studios Locally',
    unitLabelAr: 'مرة',
    unitLabelEn: 'action',
    creditsPerUnit: 0,
    isBillable: false,
    requiresBackend: false,
    isActive: true,
    descriptionAr: 'مجاني تماماً ولا يستهلك أي موارد خادم.',
    descriptionEn: 'Completely free with zero server usage.',
  },
  {
    operationKey: 'decor_edit_local',
    category: 'local_free',
    labelAr: 'تحريك وتخصيص الأثاث والعناصر',
    labelEn: 'Local Decor & Furniture Editing',
    unitLabelAr: 'مرة',
    unitLabelEn: 'action',
    creditsPerUnit: 0,
    isBillable: false,
    requiresBackend: false,
    isActive: true,
    descriptionAr: 'يتم محلياً داخل المتصفح دون خصم نقاط.',
    descriptionEn: 'Executed locally in browser with zero credit cost.',
  },
  {
    operationKey: 'camera_edit_local',
    category: 'local_free',
    labelAr: 'ضبط الكاميرات واللقطات محلياً',
    labelEn: 'Local Camera & Shot Framing',
    unitLabelAr: 'مرة',
    unitLabelEn: 'action',
    creditsPerUnit: 0,
    isBillable: false,
    requiresBackend: false,
    isActive: true,
    descriptionAr: 'حفظ وضبط زوايا الكاميرا محلياً مجاناً.',
    descriptionEn: 'Framing and local camera preset tuning are free.',
  },
  {
    operationKey: 'local_preview',
    category: 'local_free',
    labelAr: 'المعاينة المحلية والتصوير 1280×720',
    labelEn: 'Local Preview & 1280x720 Snapshot',
    unitLabelAr: 'مرة',
    unitLabelEn: 'action',
    creditsPerUnit: 0,
    isBillable: false,
    requiresBackend: false,
    isActive: true,
    descriptionAr: 'المعاينة الفورية والتقاط الصور محلياً مجاناً.',
    descriptionEn: 'Live preview and local snapshot capture cost 0 credits.',
  },
  {
    operationKey: 'local_audio_import',
    category: 'local_free',
    labelAr: 'استيراد الصوت المحلي ودمج WebM',
    labelEn: 'Local Audio Import & WebM Export',
    unitLabelAr: 'ملف',
    unitLabelEn: 'file',
    creditsPerUnit: 0,
    isBillable: false,
    requiresBackend: false,
    isActive: true,
    descriptionAr: 'المعالجة والتصدير داخل المتصفح مجاناً دون تكلفة خادم.',
    descriptionEn: 'Browser-side audio mixing and WebM recording cost 0 credits.',
  },
  {
    operationKey: 'server_ai_script',
    category: 'ai_script',
    labelAr: 'توليد سيناريو متقدم عبر الخادم',
    labelEn: 'Server AI Script Generation',
    unitLabelAr: 'طلب',
    unitLabelEn: 'request',
    creditsPerUnit: 50,
    isBillable: true,
    requiresBackend: true,
    isActive: true,
    descriptionAr: 'يتطلب ربط Backend خارجي وموافقة صريحة (غير مفعل حالياً).',
    descriptionEn: 'Requires hosted backend AI service & explicit opt-in (currently inactive).',
  },
  {
    operationKey: 'server_render_hd',
    category: 'server_render',
    labelAr: 'تصيير فيديو سحابي (MP4)',
    labelEn: 'Cloud Video Render (MP4)',
    unitLabelAr: 'دقيقة',
    unitLabelEn: 'minute',
    creditsPerUnit: 150,
    isBillable: true,
    requiresBackend: true,
    isActive: true,
    descriptionAr: 'معالجة فيديو على خادم سحابي (FFmpeg / GPU) عند التفعيل.',
    descriptionEn: 'Cloud FFmpeg/GPU rendering when hosted backend is enabled.',
  },
  {
    operationKey: 'server_media_transcode',
    category: 'media_processing',
    labelAr: 'تحويل وضغط وسائط على الخادم',
    labelEn: 'Server Media Transcoding',
    unitLabelAr: 'دقيقة',
    unitLabelEn: 'minute',
    creditsPerUnit: 40,
    isBillable: true,
    requiresBackend: true,
    isActive: true,
    descriptionAr: 'معالجة ملفات الفيديو والصوت الثقيلة على الخادم.',
    descriptionEn: 'Heavy audio/video transcoding executed on server.',
  },
];

export function createPreviewCreditSummary(): CreditSummary {
  return {
    balance: DEFAULT_TRIAL_CREDITS,
    reservedBalance: 0,
    availableBalance: DEFAULT_TRIAL_CREDITS,
    lifetimeGranted: DEFAULT_TRIAL_CREDITS,
    lifetimeConsumed: 0,
    lowBalanceThreshold: DEFAULT_LOW_BALANCE_THRESHOLD,
    isLowBalance: false,
    isFrozen: false,
    dailyLimit: 2500,
    weeklyLimit: 10000,
    monthlyLimit: 30000,
    usedToday: 0,
    usedThisWeek: 0,
    usedThisMonth: 0,
  };
}

export interface CreditCheckResult {
  allowed: boolean;
  estimatedCost: number;
  reason?: string;
}

export function evaluateOperationAgainstSummary(
  op: OperationCostDef,
  units: number,
  summary: CreditSummary,
): CreditCheckResult {
  if (!op.isActive) {
    return { allowed: false, estimatedCost: 0, reason: 'العملية غير مفعلة حالياً' };
  }
  if (!op.isBillable || op.creditsPerUnit === 0) {
    return { allowed: true, estimatedCost: 0 };
  }
  const safeUnits = Math.max(0, units);
  const cost = Math.ceil(op.creditsPerUnit * safeUnits);
  if (summary.isFrozen) {
    return { allowed: false, estimatedCost: cost, reason: 'رصيد الحساب مجمد مؤقتاً' };
  }
  if (summary.availableBalance < cost) {
    return { allowed: false, estimatedCost: cost, reason: 'الرصيد المتاح غير كافٍ لتنفيذ العملية' };
  }
  if (summary.dailyLimit !== null && summary.usedToday + cost > summary.dailyLimit) {
    return { allowed: false, estimatedCost: cost, reason: 'تم تجاوز الحد اليومي للاستهلاك' };
  }
  if (summary.weeklyLimit !== null && summary.usedThisWeek + cost > summary.weeklyLimit) {
    return { allowed: false, estimatedCost: cost, reason: 'تم تجاوز الحد الأسبوعي للاستهلاك' };
  }
  if (summary.monthlyLimit !== null && summary.usedThisMonth + cost > summary.monthlyLimit) {
    return { allowed: false, estimatedCost: cost, reason: 'تم تجاوز الحد الشهري للاستهلاك' };
  }
  return { allowed: true, estimatedCost: cost };
}
