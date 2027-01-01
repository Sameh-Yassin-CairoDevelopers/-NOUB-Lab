import type { FacialExpressionState, VisemeKeyframe, VisemeName } from '../types/studio';

export const ALL_VISEMES: VisemeName[] = [
  'AA_VI_00_Sil',
  'AA_VI_01_PP',
  'AA_VI_02_FF',
  'AA_VI_03_TH',
  'AA_VI_04_DD',
  'AA_VI_05_KK',
  'AA_VI_06_CH',
  'AA_VI_07_SS',
  'AA_VI_08_nn',
  'AA_VI_09_RR',
  'AA_VI_10_aa',
  'AA_VI_11_E',
  'AA_VI_12_I',
  'AA_VI_13_O',
  'AA_VI_14_U',
];

interface PhonemeProfile {
  viseme: VisemeName;
  jawOpen: number;
  pucker: number;
  funnel: number;
  stretch: number;
  weight: number;
}

const VISEME_PROFILES: Record<VisemeName, Omit<PhonemeProfile, 'viseme'>> = {
  AA_VI_00_Sil: { jawOpen: 0.0, pucker: 0.0, funnel: 0.0, stretch: 0.0, weight: 0.55 },
  AA_VI_01_PP: { jawOpen: 0.04, pucker: 0.16, funnel: 0.0, stretch: 0.0, weight: 0.72 },
  AA_VI_02_FF: { jawOpen: 0.1, pucker: 0.08, funnel: 0.14, stretch: 0.05, weight: 0.75 },
  AA_VI_03_TH: { jawOpen: 0.16, pucker: 0.0, funnel: 0.08, stretch: 0.08, weight: 0.76 },
  AA_VI_04_DD: { jawOpen: 0.18, pucker: 0.0, funnel: 0.04, stretch: 0.1, weight: 0.76 },
  AA_VI_05_KK: { jawOpen: 0.24, pucker: 0.0, funnel: 0.04, stretch: 0.06, weight: 0.78 },
  AA_VI_06_CH: { jawOpen: 0.2, pucker: 0.12, funnel: 0.24, stretch: 0.0, weight: 0.8 },
  AA_VI_07_SS: { jawOpen: 0.12, pucker: 0.0, funnel: 0.06, stretch: 0.2, weight: 0.72 },
  AA_VI_08_nn: { jawOpen: 0.16, pucker: 0.0, funnel: 0.02, stretch: 0.08, weight: 0.72 },
  AA_VI_09_RR: { jawOpen: 0.22, pucker: 0.08, funnel: 0.16, stretch: 0.0, weight: 0.74 },
  AA_VI_10_aa: { jawOpen: 0.52, pucker: 0.0, funnel: 0.08, stretch: 0.06, weight: 1.0 },
  AA_VI_11_E: { jawOpen: 0.34, pucker: 0.0, funnel: 0.0, stretch: 0.26, weight: 0.9 },
  AA_VI_12_I: { jawOpen: 0.22, pucker: 0.0, funnel: 0.0, stretch: 0.32, weight: 0.88 },
  AA_VI_13_O: { jawOpen: 0.38, pucker: 0.3, funnel: 0.36, stretch: 0.0, weight: 0.95 },
  AA_VI_14_U: { jawOpen: 0.24, pucker: 0.42, funnel: 0.28, stretch: 0.0, weight: 0.92 },
};

const ARABIC_CHAR_MAP: Record<string, VisemeName> = {
  // Bilabial
  ب: 'AA_VI_01_PP',
  م: 'AA_VI_01_PP',
  پ: 'AA_VI_01_PP',
  // Labiodental
  ف: 'AA_VI_02_FF',
  ڤ: 'AA_VI_02_FF',
  // Dental/Interdental
  ث: 'AA_VI_03_TH',
  ذ: 'AA_VI_03_TH',
  ظ: 'AA_VI_03_TH',
  // Alveolar
  ت: 'AA_VI_04_DD',
  د: 'AA_VI_04_DD',
  ط: 'AA_VI_04_DD',
  ض: 'AA_VI_04_DD',
  ل: 'AA_VI_04_DD',
  // Velar / Pharyngeal
  ك: 'AA_VI_05_KK',
  ق: 'AA_VI_05_KK',
  خ: 'AA_VI_05_KK',
  غ: 'AA_VI_05_KK',
  گ: 'AA_VI_05_KK',
  // Postalveolar
  ج: 'AA_VI_06_CH',
  ش: 'AA_VI_06_CH',
  چ: 'AA_VI_06_CH',
  // Sibilant
  س: 'AA_VI_07_SS',
  ص: 'AA_VI_07_SS',
  ز: 'AA_VI_07_SS',
  // Nasal
  ن: 'AA_VI_08_nn',
  // Rhotic
  ر: 'AA_VI_09_RR',
  // Open vowels / guttural
  ا: 'AA_VI_10_aa',
  أ: 'AA_VI_10_aa',
  إ: 'AA_VI_12_I',
  آ: 'AA_VI_10_aa',
  ع: 'AA_VI_10_aa',
  ء: 'AA_VI_10_aa',
  'َ': 'AA_VI_10_aa',
  'ً': 'AA_VI_10_aa',
  // E / H
  ه: 'AA_VI_11_E',
  ح: 'AA_VI_11_E',
  ة: 'AA_VI_11_E',
  // I / Y
  ي: 'AA_VI_12_I',
  ى: 'AA_VI_12_I',
  ئ: 'AA_VI_12_I',
  'ِ': 'AA_VI_12_I',
  'ٍ': 'AA_VI_12_I',
  // O / U
  و: 'AA_VI_13_O',
  ؤ: 'AA_VI_13_O',
  'ُ': 'AA_VI_14_U',
  'ٌ': 'AA_VI_14_U',
};

function charPairToViseme(curr: string, next: string): { viseme: VisemeName; skip: boolean } {
  const c = curr.toLowerCase();
  const n = next.toLowerCase();
  const pair = c + n;

  // English digraphs
  if (pair === 'th') return { viseme: 'AA_VI_03_TH', skip: true };
  if (pair === 'sh' || pair === 'ch') return { viseme: 'AA_VI_06_CH', skip: true };
  if (pair === 'ph') return { viseme: 'AA_VI_02_FF', skip: true };
  if (pair === 'oo' || pair === 'ou') return { viseme: 'AA_VI_14_U', skip: true };
  if (pair === 'ee' || pair === 'ea') return { viseme: 'AA_VI_12_I', skip: true };

  // Arabic mapping
  if (ARABIC_CHAR_MAP[curr]) {
    return { viseme: ARABIC_CHAR_MAP[curr], skip: false };
  }

  // Punctuation / pauses
  if (/[\s،,.;:!?؟…]/.test(curr)) {
    return { viseme: 'AA_VI_00_Sil', skip: false };
  }

  // English single letters
  if ('bpm'.includes(c)) return { viseme: 'AA_VI_01_PP', skip: false };
  if ('fv'.includes(c)) return { viseme: 'AA_VI_02_FF', skip: false };
  if ('tdl'.includes(c)) return { viseme: 'AA_VI_04_DD', skip: false };
  if ('kgq'.includes(c)) return { viseme: 'AA_VI_05_KK', skip: false };
  if ('j'.includes(c)) return { viseme: 'AA_VI_06_CH', skip: false };
  if ('szxc'.includes(c)) return { viseme: 'AA_VI_07_SS', skip: false };
  if ('n'.includes(c)) return { viseme: 'AA_VI_08_nn', skip: false };
  if ('r'.includes(c)) return { viseme: 'AA_VI_09_RR', skip: false };
  if ('a'.includes(c)) return { viseme: 'AA_VI_10_aa', skip: false };
  if ('eh'.includes(c)) return { viseme: 'AA_VI_11_E', skip: false };
  if ('iy'.includes(c)) return { viseme: 'AA_VI_12_I', skip: false };
  if ('o'.includes(c)) return { viseme: 'AA_VI_13_O', skip: false };
  if ('uw'.includes(c)) return { viseme: 'AA_VI_14_U', skip: false };

  return { viseme: 'AA_VI_00_Sil', skip: false };
}

/**
 * Estimates a comfortable broadcast reading duration (seconds) for Arabic or English text.
 */
export function estimateSpeechDurationSec(text: string, rate = 1.0): number {
  const clean = text.trim();
  if (!clean) return 1.5;
  const words = clean.split(/\s+/).filter(Boolean).length;
  // Broadcast anchor pace: ~2.15 words/sec Arabic, ~2.4 words/sec English
  const hasArabic = /[\u0600-\u06FF]/.test(clean);
  const wps = hasArabic ? 2.1 : 2.35;
  const baseSec = Math.max(2.0, words / wps + 0.65);
  return baseSec / Math.max(0.6, Math.min(1.6, rate));
}

/**
 * Converts Arabic or English broadcast dialogue into a normalized viseme timeline [0..1].
 */
export function buildVisemeTimeline(text: string): VisemeKeyframe[] {
  const chars = Array.from(text.trim());
  if (chars.length === 0) {
    return [{ time: 0, viseme: 'AA_VI_00_Sil', jawOpen: 0, pucker: 0, funnel: 0, stretch: 0, browAccent: 0 }];
  }

  const raw: { viseme: VisemeName; weight: number; pause: boolean; punct: boolean }[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === 'ْ' || ch === 'ّ') continue;
    const next = chars[i + 1] ?? '';
    const { viseme, skip } = charPairToViseme(ch, next);
    if (skip) i++;
    const isPunct = /[،,.;:!?؟…]/.test(ch);
    const isSpace = /\s/.test(ch);
    // Skip redundant consecutive silences
    if (viseme === 'AA_VI_00_Sil' && raw.length > 0 && raw[raw.length - 1].viseme === 'AA_VI_00_Sil' && !isPunct) {
      continue;
    }
    raw.push({
      viseme,
      weight: isPunct ? 1.7 : isSpace ? 0.45 : VISEME_PROFILES[viseme].weight,
      pause: isSpace || isPunct,
      punct: isPunct,
    });
  }

  if (raw.length === 0) {
    return [{ time: 0, viseme: 'AA_VI_00_Sil', jawOpen: 0, pucker: 0, funnel: 0, stretch: 0, browAccent: 0 }];
  }

  const totalWeight = raw.reduce((acc, r) => acc + r.weight, 0) || 1;
  let cursor = 0;
  const frames: VisemeKeyframe[] = [
    {
      time: 0,
      viseme: 'AA_VI_00_Sil',
      jawOpen: 0,
      pucker: 0,
      funnel: 0,
      stretch: 0,
      browAccent: 0,
    },
    ...raw.map((item, idx) => {
      const t = 0.02 + (cursor / totalWeight) * 0.96;
      cursor += item.weight;
      const prof = VISEME_PROFILES[item.viseme];
      const phrasePulse = Math.sin((idx / Math.max(1, raw.length)) * Math.PI * 3.0) * 0.5 + 0.5;
      const isOpenVowel =
        item.viseme === 'AA_VI_10_aa' || item.viseme === 'AA_VI_11_E' || item.viseme === 'AA_VI_13_O';
      return {
        time: t,
        viseme: item.viseme,
        jawOpen: prof.jawOpen,
        pucker: prof.pucker,
        funnel: prof.funnel,
        stretch: prof.stretch,
        browAccent: isOpenVowel ? 0.14 + phrasePulse * 0.22 : 0.04,
      };
    }),
  ];

  frames.push({
    time: 1.0,
    viseme: 'AA_VI_00_Sil',
    jawOpen: 0,
    pucker: 0,
    funnel: 0,
    stretch: 0,
    browAccent: 0,
  });

  return frames;
}

export function createNeutralExpression(smileBaseline = 0.46): FacialExpressionState {
  const visemes = ALL_VISEMES.reduce(
    (acc, v) => {
      acc[v] = 0;
      return acc;
    },
    {} as Record<VisemeName, number>,
  );
  visemes.AA_VI_00_Sil = 1;
  const s = Math.max(0.22, Math.min(0.85, smileBaseline));
  return {
    visemes,
    jawOpen: 0,
    pucker: 0,
    funnel: 0,
    stretch: 0,
    smileLeft: s,
    smileRight: s * 0.96,
    cheekSquint: s * 0.42,
    blink: 0,
    browInnerUp: 0.05,
    browOuterUp: 0.08,
    dimple: s * 0.35,
  };
}

export interface FacialDnaOptions {
  blinkRatePerMin?: number;
  facialExpressiveness?: number;
  browLiftDelta?: number;
  smileDelta?: number;
  audioAmpBoost?: number; // 0..1 optional real-audio amplitude multiplier
}

/**
 * Evaluates a smooth, permanently smiling facial muscle state at normalized progress `progress01`
 * within the current speech timeline, writing directly into `out` to avoid GC churn.
 * Strictly guarantees jawOpen === 0 and mouth visemes closed whenever not actively speaking.
 */
export function sampleFacialExpressionInto(
  out: FacialExpressionState,
  timeline: VisemeKeyframe[] | null,
  progress01: number,
  isSpeaking: boolean,
  smileBaseline: number,
  elapsedSec: number,
  phaseOffset: number,
  dnaOptions?: FacialDnaOptions,
): void {
  // Zero visemes first
  for (let i = 0; i < ALL_VISEMES.length; i++) {
    out.visemes[ALL_VISEMES[i]] = 0;
  }

  // Variable natural blink driven by Character DNA blinkRatePerMin (~10-24 blinks/min)
  const bpm = Math.max(8, Math.min(28, dnaOptions?.blinkRatePerMin ?? 15));
  const avgPeriod = 60 / bpm;
  const cycleIdx = Math.floor((elapsedSec + phaseOffset * 2.13) / avgPeriod);
  const jitter = Math.sin(cycleIdx * 12.9898 + phaseOffset) * 0.22;
  const localBlinkPeriod = Math.max(1.8, avgPeriod * (1 + jitter));
  const bPhase = (elapsedSec + phaseOffset * 2.13) % localBlinkPeriod;
  const blink = bPhase < 0.165 ? Math.sin((bPhase / 0.165) * Math.PI) : 0;
  out.blink = blink;

  const exprGain = Math.max(0.25, Math.min(1.6, dnaOptions?.facialExpressiveness ?? 1.0));
  const smileDelta = dnaOptions?.smileDelta ?? 0;
  const browDelta = dnaOptions?.browLiftDelta ?? 0;
  const baseSmile = Math.max(0.18, Math.min(0.95, smileBaseline + 0.14 + smileDelta * exprGain));
  const warmPulse = Math.sin(elapsedSec * 1.15 + phaseOffset) * 0.036;

  // STRICT silence mouth-closed safety guard
  if (!isSpeaking || !timeline || timeline.length < 2 || progress01 <= 0.005 || progress01 >= 0.995) {
    out.visemes.AA_VI_00_Sil = 1;
    out.jawOpen = 0;
    out.pucker = 0;
    out.funnel = 0;
    out.stretch = 0;
    out.smileLeft = Math.min(0.96, baseSmile + warmPulse);
    out.smileRight = Math.min(0.96, baseSmile * 0.98 + warmPulse);
    out.cheekSquint = Math.min(0.72, baseSmile * 0.5 + Math.max(0, warmPulse));
    out.browInnerUp = Math.max(0, Math.min(0.65, 0.08 + browDelta * 0.35 + Math.sin(elapsedSec * 0.7 + phaseOffset) * 0.035));
    out.browOuterUp = Math.max(0, Math.min(0.65, 0.11 + browDelta * 0.4 + Math.sin(elapsedSec * 0.55 + phaseOffset + 1.1) * 0.04));
    out.dimple = baseSmile * 0.44;
    return;
  }

  const p = Math.max(0, Math.min(1, progress01));
  let idx = 0;
  while (idx < timeline.length - 2 && timeline[idx + 1].time <= p) {
    idx++;
  }
  const a = timeline[idx];
  const b = timeline[idx + 1];
  const span = Math.max(0.0001, b.time - a.time);
  const localT = Math.max(0, Math.min(1, (p - a.time) / span));
  const smooth = localT * localT * (3 - 2 * localT);

  const wA = (1 - smooth) * 0.92;
  const wB = smooth * 0.92;

  out.visemes[a.viseme] = (out.visemes[a.viseme] ?? 0) + wA;
  out.visemes[b.viseme] = (out.visemes[b.viseme] ?? 0) + wB;

  const ampFactor = dnaOptions?.audioAmpBoost !== undefined ? 0.65 + dnaOptions.audioAmpBoost * 0.55 : 1.0;
  const speechMod = (0.88 + Math.sin(elapsedSec * 9.5 + phaseOffset) * 0.12) * ampFactor;
  const jaw = (a.jawOpen * (1 - smooth) + b.jawOpen * smooth) * speechMod;
  out.jawOpen = Math.max(0, Math.min(0.7, jaw));
  out.pucker = (a.pucker * (1 - smooth) + b.pucker * smooth) * 0.85;
  out.funnel = (a.funnel * (1 - smooth) + b.funnel * smooth) * 0.85;
  out.stretch = (a.stretch * (1 - smooth) + b.stretch * smooth) * 0.78;

  const vowelOpenDamp = 1 - Math.min(0.24, out.jawOpen * 0.3 + out.pucker * 0.22);
  out.smileLeft = Math.max(0.22, baseSmile * vowelOpenDamp + warmPulse * 0.8);
  out.smileRight = Math.max(0.21, baseSmile * 0.98 * vowelOpenDamp + warmPulse * 0.8);
  out.cheekSquint = Math.max(0.18, baseSmile * 0.5 + jaw * 0.16);
  out.dimple = Math.max(0.15, baseSmile * 0.4);

  const browTarget = a.browAccent * (1 - smooth) + b.browAccent * smooth;
  out.browInnerUp = Math.max(
    0,
    Math.min(0.75, 0.08 + (browTarget * 0.72 + browDelta) * exprGain + Math.sin(elapsedSec * 2.1 + phaseOffset) * 0.045),
  );
  out.browOuterUp = Math.max(
    0,
    Math.min(0.78, 0.1 + (browTarget * 0.92 + browDelta * 1.1) * exprGain + Math.cos(elapsedSec * 1.7 + phaseOffset) * 0.045),
  );
}
