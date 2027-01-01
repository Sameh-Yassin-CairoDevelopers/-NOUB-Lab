import type {
  ActiveStudioSetId,
  BroadcastSegment,
  CameraMotionId,
  CameraShotId,
  DialogueBeat,
  GraphicCue,
  PerformanceMood,
} from '../types/studio';
import { estimateSpeechDurationSec } from './lipSyncEngine';

/**
 * Deterministic Production & Direction Engine for NOUB Studio.
 * - Zero paid AI/TTS API calls; operates 100% locally in browser or alongside saved Supabase episodes.
 * - Respects script approval lock: approved segments are NEVER overwritten silently.
 * - Supports both Standard Production (auto-directed) and Advanced Direction (fine-grained overrides).
 */

export interface CompiledTimelineShot {
  index: number;
  segIdx: number;
  beatIdx: number;
  segId: string;
  beatId: string;
  headline: string;
  speaker: 'A' | 'B';
  text: string;
  cameraShot: CameraShotId | 'keep';
  cameraMotion: CameraMotionId;
  performanceMood: PerformanceMood;
  gestureSeed: number;
  startSec: number;
  durationSec: number;
  pauseAfterSec: number;
  endSec: number;
  hasCustomCamera: boolean;
}

export interface CompiledProductionTimeline {
  shots: CompiledTimelineShot[];
  totalDurationSec: number;
  shotCount: number;
  warnings: string[];
}

export function pickMoodForText(text: string, isAr: boolean): PerformanceMood {
  const lower = text.toLowerCase();
  if (/عاجل|حصري|انطلاق|مفاجأة|breaking|exclusive|launch|exciting/.test(lower)) {
    return 'energetic';
  }
  if (/تحدي|مشكلة|أمان|سلامة|صحة|challenge|safety|health|care|support/.test(lower)) {
    return 'empathetic';
  }
  if (/مرحباً|أهلاً|صباح|نناقش|welcome|hello|discuss|explore/.test(lower)) {
    return isAr ? 'engaged' : 'engaged';
  }
  return 'calm';
}

export function buildScriptSegmentsFromIdea(params: {
  ideaBrief: string;
  title: string;
  lang: 'ar' | 'en';
  existingSegments?: BroadcastSegment[];
  forceReplaceApproved?: boolean;
}): { segments: BroadcastSegment[]; blockedByApproval: boolean } {
  const isAr = params.lang === 'ar';
  const hasApproved = Boolean(params.existingSegments?.some((s) => s.scriptApproved));
  if (hasApproved && !params.forceReplaceApproved) {
    return {
      segments: params.existingSegments ?? [],
      blockedByApproval: true,
    };
  }

  const raw = params.ideaBrief.trim();
  const title = params.title.trim() || (isAr ? 'حلقة جديدة' : 'New Episode');
  const lines = raw
    .split(/\n+|[.؟!؛]+/g)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const stamp = Date.now();
  const corePoints =
    lines.length > 0
      ? lines.slice(0, 6)
      : isAr
        ? [
            `مقدمة حول موضوع ${title} وأهميته للجمهور المستهدف.`,
            `استعراض أبرز التفاصيل والفرص العملية المرتبطة بالفكرة.`,
            `خلاصة سريعة ورسالة ختامية واضحة للمشاهد.`,
          ]
        : [
            `Introduction to ${title} and why it matters to our audience.`,
            `Key practical highlights and concrete insights behind the topic.`,
            `Clear closing takeaway and call to action for viewers.`,
          ];

  // Group into 2–3 structured scenes: Opening -> Core -> Closing
  const segCount = Math.max(2, Math.min(3, Math.ceil(corePoints.length / 2)));
  const chunkSize = Math.ceil(corePoints.length / segCount);
  const segments: BroadcastSegment[] = [];

  for (let s = 0; s < segCount; s++) {
    const slice = corePoints.slice(s * chunkSize, (s + 1) * chunkSize);
    if (slice.length === 0) continue;
    const isFirst = s === 0;
    const isLast = s === segCount - 1;
    const headline = isFirst
      ? title
      : isLast
        ? isAr
          ? 'الخلاصة والخطوة التالية'
          : 'Takeaways & Next Steps'
        : isAr
          ? `المحور ${s + 1}: التفاصيل الأساسية`
          : `Section ${s + 1}: Key Insights`;

    const beats: DialogueBeat[] = slice.map((point, idx) => {
      const speaker: 'A' | 'B' = (s + idx) % 2 === 0 ? 'A' : 'B';
      const prefix =
        isFirst && idx === 0
          ? isAr
            ? 'أهلاً بكم في NOUB Studio. '
            : 'Welcome to NOUB Studio. '
          : '';
      const suffix =
        isLast && idx === slice.length - 1
          ? isAr
            ? ' شكراً لمتابعتكم ونلتقيكم في إنتاج قادم.'
            : ' Thank you for watching — see you in the next production.'
          : '';
      return {
        id: `prod-seg-${s}-b-${idx}-${stamp}`,
        speaker,
        text: `${prefix}${point}${suffix}`.trim(),
        cameraShot: isFirst && idx === 0 ? 'wide' : speaker === 'A' ? 'hostA' : 'hostB',
        cameraMotion: isFirst && idx === 0 ? 'zoomIn' : isLast && idx === slice.length - 1 ? 'zoomOut' : 'smooth',
        pauseAfterMs: 320,
        performanceMood: pickMoodForText(point, isAr),
        gestureSeed: s * 17 + idx * 11 + 3,
      };
    });

    segments.push({
      id: `prod-seg-${s}-${stamp}`,
      headline,
      subhead: isAr ? `إعداد سيناريو · ${title}` : `Scripted · ${title}`,
      beats,
      scriptApproved: false,
      transitionType: isFirst ? 'zoomIn' : 'smooth',
    });
  }

  return { segments, blockedByApproval: false };
}

/**
 * Standard Production Auto-Director:
 * Automatically builds balanced camera shots, motions, varied non-repetitive gesture seeds,
 * host performance moods, and synchronized lower-third graphic cues without altering script text!
 */
export function applyStandardAutoDirection(params: {
  segments: BroadcastSegment[];
  setId: ActiveStudioSetId;
  speechRate?: number;
  lang: 'ar' | 'en';
}): { segments: BroadcastSegment[]; graphicsCues: GraphicCue[] } {
  const rate = Math.max(0.75, Math.min(1.35, params.speechRate ?? 1.0));
  const isCommercial = params.setId === 'brand_demo_stage' || params.setId === 'extended_stage';
  const isAr = params.lang === 'ar';

  const graphicsCues: GraphicCue[] = [];
  let cursorSec = 0;

  const updatedSegments = params.segments.map((seg, sIdx) => {
    const segStart = cursorSec;
    const updatedBeats = seg.beats.map((beat, bIdx) => {
      const isOpening = sIdx === 0 && bIdx === 0;
      const isClosing =
        sIdx === params.segments.length - 1 && bIdx === seg.beats.length - 1;
      let cameraShot: CameraShotId;
      let cameraMotion: CameraMotionId;

      if (isOpening) {
        cameraShot = 'wide';
        cameraMotion = 'zoomIn';
      } else if (isClosing) {
        cameraShot = 'twoShotTight';
        cameraMotion = 'zoomOut';
      } else if (isCommercial && bIdx % 3 === 1) {
        cameraShot = 'hero';
        cameraMotion = 'orbitSlow';
      } else if (bIdx % 4 === 2) {
        cameraShot = beat.speaker === 'A' ? 'otsB' : 'otsA';
        cameraMotion = 'smooth';
      } else if (bIdx % 4 === 3) {
        cameraShot = 'twoShotTight';
        cameraMotion = 'smooth';
      } else {
        cameraShot = beat.speaker === 'A' ? 'hostA' : 'hostB';
        cameraMotion = bIdx % 2 === 0 ? 'smooth' : 'zoomIn';
      }

      const dur = beat.durationSecOverride ?? estimateSpeechDurationSec(beat.text, rate);
      cursorSec += dur + (beat.pauseAfterMs ?? 280) / 1000;

      // Preserve user text strictly — only direct camera, motion, mood & gesture cadence
      return {
        ...beat,
        cameraShot,
        cameraMotion,
        performanceMood: pickMoodForText(beat.text, isAr),
        gestureSeed: ((sIdx + 1) * 31 + (bIdx + 1) * 19) % 97,
      };
    });

    graphicsCues.push({
      id: `cue-auto-${seg.id}`,
      title: seg.headline,
      subtitle: seg.subhead,
      badgeText: isAr ? `المشهد ${sIdx + 1}` : `Scene ${sIdx + 1}`,
      startSec: Number(segStart.toFixed(1)),
      durationSec: Math.max(3.5, Math.min(8, Number((cursorSec - segStart) * 0.72))),
      position: 'top_start',
      sceneId: seg.id,
    });

    return {
      ...seg,
      beats: updatedBeats,
      transitionType: seg.transitionType ?? (sIdx === 0 ? 'zoomIn' : 'smooth'),
    };
  });

  return { segments: updatedSegments, graphicsCues };
}

export function compileProductionTimeline(
  segments: BroadcastSegment[],
  speechRate = 1.0,
): CompiledProductionTimeline {
  const shots: CompiledTimelineShot[] = [];
  const warnings: string[] = [];
  let cursor = 0;
  let idx = 0;
  const rate = Math.max(0.75, Math.min(1.35, speechRate));

  segments.forEach((seg, segIdx) => {
    if (!seg.beats || seg.beats.length === 0) {
      warnings.push(`المشهد ${segIdx + 1} (${seg.headline || 'بدون عنوان'}) لا يحتوي على فقرات حوار.`);
      return;
    }
    seg.beats.forEach((beat, beatIdx) => {
      const text = beat.text.trim();
      if (!text) {
        warnings.push(`المشهد ${segIdx + 1} — اللقطة ${beatIdx + 1} تحتوي على نص فارغ.`);
      }
      const dur = Math.max(
        1.2,
        beat.durationSecOverride ?? estimateSpeechDurationSec(text || '...', rate),
      );
      const pauseSec = Math.max(0, (beat.pauseAfterMs ?? 260) / 1000);
      const shot: CompiledTimelineShot = {
        index: idx++,
        segIdx,
        beatIdx,
        segId: seg.id,
        beatId: beat.id,
        headline: seg.headline,
        speaker: beat.speaker,
        text,
        cameraShot: beat.cameraShot,
        cameraMotion: beat.cameraMotion,
        performanceMood: beat.performanceMood ?? 'engaged',
        gestureSeed: beat.gestureSeed ?? idx * 13,
        startSec: Number(cursor.toFixed(2)),
        durationSec: Number(dur.toFixed(2)),
        pauseAfterSec: Number(pauseSec.toFixed(2)),
        endSec: Number((cursor + dur + pauseSec).toFixed(2)),
        hasCustomCamera: Boolean(beat.customCamera),
      };
      shots.push(shot);
      cursor += dur + pauseSec;
    });
  });

  return {
    shots,
    totalDurationSec: Number(cursor.toFixed(2)),
    shotCount: shots.length,
    warnings,
  };
}

export function findActiveGraphicCue(
  cues: GraphicCue[],
  elapsedSec: number,
): GraphicCue | null {
  for (const cue of cues) {
    if (elapsedSec >= cue.startSec && elapsedSec <= cue.startSec + cue.durationSec) {
      return cue;
    }
  }
  return null;
}

export function energyMultiplierForMood(mood?: PerformanceMood): number {
  switch (mood) {
    case 'calm':
      return 0.72;
    case 'empathetic':
      return 0.84;
    case 'energetic':
      return 1.15;
    case 'engaged':
    default:
      return 0.96;
  }
}
