/**
 * Local Zero-Cost Audio Studio for NOUB Studio.
 *
 * Includes:
 * - In-app Microphone Recorder (MediaRecorder with Chrome/Edge/Firefox MIME fallback).
 * - Multi-track Audio Mixer & Auto-Ducking envelope math.
 * - Real-time Web Audio DSP Chain (Gain, Speed, Pitch Shift*, Fade In/Out,
 *   3-band EQ, Highpass/Lowpass Noise Filter, Compressor, Peak Normalization, Trim).
 *   *Honest note: Pitch Shift changes tonal pitch/speed; it is NOT neural voice identity conversion.
 * - Original Procedural Royalty-Free Music & SFX Library (10 commercial-safe synthesized assets).
 * - IndexedDB + localStorage persistence so recorded clips can be reused across episodes & ads.
 */

export type AudioTrackRole =
  | 'host_voice'
  | 'bg_music'
  | 'intro_outro'
  | 'sfx'
  | 'transition_sfx'
  | 'ad_voiceover'
  | 'scene_recording';

export interface AudioDspSettings {
  gain: number; // 0..2.0
  speed: number; // 0.5..1.75
  pitchSemitones: number; // -12..+12 (honest pitch shift, NOT voice cloning)
  fadeInSec: number; // 0..5
  fadeOutSec: number; // 0..5
  noiseFilterEnabled: boolean; // local highpass (90Hz) + lowpass (7.5kHz) cleanup
  eqLowDb: number; // -12..+12
  eqMidDb: number; // -12..+12
  eqHighDb: number; // -12..+12
  compressorEnabled: boolean;
  normalizeEnabled: boolean;
  trimStartSec: number;
  trimEndSec: number; // 0 means full duration
  offsetSec: number;
  loop: boolean;
  muted: boolean;
}

export interface MultiTrackAudioClip {
  id: string;
  name: string;
  role: AudioTrackRole;
  sourceType: 'mic_recording' | 'uploaded_file' | 'procedural_library';
  libraryAssetId?: string;
  mimeType: string;
  durationSec: number;
  dsp: AudioDspSettings;
  reusableTag?: string; // e.g., advertiser kit id or 'intro'
  createdAt: string;
  /** Transient runtime object URL or data URL (small recordings stored in IndexedDB) */
  objectUrl?: string;
}

export interface DuckingConfig {
  enabled: boolean;
  /** Attenuation factor applied to music while speech is active (0.12 = 12% music level) */
  duckLevel: number;
  /** Smooth fade-down speed in ms */
  attackMs: number;
  /** Smooth fade-up recovery in ms */
  releaseMs: number;
}

export interface ProceduralAudioAsset {
  id: string;
  titleAr: string;
  titleEn: string;
  category: 'music_intro' | 'music_bed' | 'music_outro' | 'sfx' | 'transition' | 'ad_sting';
  durationSec: number;
  moodAr: string;
  licenseLabel: string;
  sourceLabel: string;
  bpm?: number;
}

export const ROYALTY_FREE_AUDIO_LIBRARY: ProceduralAudioAsset[] = [
  {
    id: 'noub_opening_theme',
    titleAr: 'مقدمة برنامج إعلامي (Opening)',
    titleEn: 'Broadcast Opening Theme',
    category: 'music_intro',
    durationSec: 12,
    moodAr: 'حماسي وواثق',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
    bpm: 112,
  },
  {
    id: 'noub_calm_knowledge_bed',
    titleAr: 'خلفية معرفية هادئة (Bed)',
    titleEn: 'Calm Knowledge Bed',
    category: 'music_bed',
    durationSec: 24,
    moodAr: 'ذكي ومتزن للشرح',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
    bpm: 92,
  },
  {
    id: 'noub_story_tension_bed',
    titleAr: 'خلفية سرد وتشويق (Tension)',
    titleEn: 'Story & Tension Bed',
    category: 'music_bed',
    durationSec: 20,
    moodAr: 'غامض وهادئ للحكاية',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
    bpm: 84,
  },
  {
    id: 'noub_tech_pulse_bed',
    titleAr: 'نبض تقني وعصري (Pulse)',
    titleEn: 'Modern Tech Pulse Bed',
    category: 'music_bed',
    durationSec: 18,
    moodAr: 'عصري وسريع الإيقاع',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
    bpm: 120,
  },
  {
    id: 'noub_closing_theme',
    titleAr: 'موسيقى ختام دافئة (Outro)',
    titleEn: 'Warm Closing Outro',
    category: 'music_outro',
    durationSec: 10,
    moodAr: 'دافئ ومرحّب',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
    bpm: 96,
  },
  {
    id: 'noub_ad_sting',
    titleAr: 'نغمة إعلانية سريعة (Ad Sting)',
    titleEn: 'Commercial Brand Sting',
    category: 'ad_sting',
    durationSec: 3.2,
    moodAr: 'إعلاني لامع',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
  },
  {
    id: 'noub_whoosh_sfx',
    titleAr: 'مؤثر انتقال سريع (Whoosh)',
    titleEn: 'Air Whoosh Transition',
    category: 'transition',
    durationSec: 0.9,
    moodAr: 'انتقال بصري ناعم',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
  },
  {
    id: 'noub_info_pop_sfx',
    titleAr: 'نغمة ظهور معلومة (Pop)',
    titleEn: 'Info Graphic Pop',
    category: 'sfx',
    durationSec: 0.35,
    moodAr: 'واضح ومختصر',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
  },
  {
    id: 'noub_reveal_chime',
    titleAr: 'جرس كشف المنتج (Reveal)',
    titleEn: 'Product Reveal Chime',
    category: 'sfx',
    durationSec: 1.6,
    moodAr: 'إيجابي وفخم',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
  },
  {
    id: 'noub_dramatic_hit',
    titleAr: 'ضربة درامية قصيرة (Hit)',
    titleEn: 'Broadcast Dramatic Hit',
    category: 'sfx',
    durationSec: 1.8,
    moodAr: 'تركيز درامي',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Built-in Web Audio Synthesizer',
  },
];

export const DEFAULT_DSP_SETTINGS: AudioDspSettings = {
  gain: 1.0,
  speed: 1.0,
  pitchSemitones: 0,
  fadeInSec: 0.08,
  fadeOutSec: 0.15,
  noiseFilterEnabled: true,
  eqLowDb: 0,
  eqMidDb: 1.5,
  eqHighDb: 1.0,
  compressorEnabled: true,
  normalizeEnabled: true,
  trimStartSec: 0,
  trimEndSec: 0,
  offsetSec: 0,
  loop: false,
  muted: false,
};

export const DEFAULT_DUCKING_CONFIG: DuckingConfig = {
  enabled: true,
  duckLevel: 0.18,
  attackMs: 140,
  releaseMs: 420,
};

/** Clamps trim start/end safely against an audio clip's total duration */
export function clampTrimRange(
  durationSec: number,
  trimStartSec: number,
  trimEndSec: number,
): { start: number; end: number; effectiveDuration: number } {
  const safeDur = Math.max(0.1, durationSec);
  const start = Math.max(0, Math.min(safeDur - 0.1, trimStartSec));
  const rawEnd = trimEndSec <= 0 ? safeDur : trimEndSec;
  const end = Math.max(start + 0.1, Math.min(safeDur, rawEnd));
  return { start, end, effectiveDuration: Number((end - start).toFixed(3)) };
}

/** Computes target background music multiplier under Auto-Ducking */
export function computeDuckedMusicGain(
  baseMusicGain: number,
  voiceActive: boolean,
  ducking: DuckingConfig,
): number {
  const safeBase = Math.max(0, Math.min(2, baseMusicGain));
  if (!ducking.enabled || !voiceActive) return safeBase;
  const factor = Math.max(0.05, Math.min(1, ducking.duckLevel));
  return Number((safeBase * factor).toFixed(4));
}

/** Detects best MediaRecorder MIME type supported by Chrome / Edge / Firefox / Safari */
export function detectSupportedAudioMime(
  isTypeSupported?: (mime: string) => boolean,
): string {
  const check =
    isTypeSupported ??
    ((m: string) =>
      typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
        ? MediaRecorder.isTypeSupported(m)
        : false);

  const candidates = [
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    try {
      if (check(mime)) return mime;
    } catch {
      // ignore unsupported check errors
    }
  }
  return '';
}

export function detectSupportedVideoExportMime(
  isTypeSupported?: (mime: string) => boolean,
): { mimeType: string; browserNoteAr: string } {
  const check =
    isTypeSupported ??
    ((m: string) =>
      typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
        ? MediaRecorder.isTypeSupported(m)
        : false);

  const candidates: Array<{ mime: string; note: string }> = [
    { mime: 'video/webm;codecs=vp9,opus', note: 'VP9 + Opus — أفضل جودة (Chrome / Edge)' },
    { mime: 'video/webm;codecs=vp8,opus', note: 'VP8 + Opus — متوافق مع Firefox / Chrome' },
    { mime: 'video/webm', note: 'WebM افتراضي' },
    { mime: 'video/mp4', note: 'MP4 مدعوم محلياً (Safari / متصفحات حديثة)' },
  ];
  for (const item of candidates) {
    try {
      if (check(item.mime)) {
        return { mimeType: item.mime, browserNoteAr: item.note };
      }
    } catch {
      // ignore
    }
  }
  return { mimeType: 'video/webm', browserNoteAr: 'وضع التوافق الافتراضي (يوصى بـ Chrome/Edge)' };
}

/** Synthesizes peak normalization factor from an AudioBuffer */
export function computePeakNormalizeGain(buffer: AudioBuffer, targetPeak = 0.92): number {
  let maxPeak = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }
  if (maxPeak < 0.001) return 1.0;
  return Math.max(0.25, Math.min(3.5, targetPeak / maxPeak));
}

// =============================================================================
// IndexedDB clip storage so recorded voiceovers & reusable ad clips persist locally
// =============================================================================
const IDB_NAME = 'noub_audio_studio_db';
const IDB_STORE = 'clips';
const META_KEY = 'noub_studio_audio_clips_meta_v1';

function openClipsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveClipBlobToDb(id: string, blob: Blob): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openClipsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadClipBlobFromDb(id: string): Promise<Blob | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openClipsDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteClipBlobFromDb(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openClipsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup failure
  }
}

export function loadSavedAudioClipsMeta(): MultiTrackAudioClip[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAudioClipsMeta(clips: MultiTrackAudioClip[]): void {
  if (typeof localStorage === 'undefined') return;
  const sanitized = clips.map(({ objectUrl: _drop, ...rest }) => rest);
  localStorage.setItem(META_KEY, JSON.stringify(sanitized.slice(0, 80)));
}

// =============================================================================
// Runtime Procedural Synthesizer + DSP Playback Runner
// =============================================================================
export class AudioStudioRuntime {
  private ctx: AudioContext | null = null;
  private externalDestNode: AudioNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private activeSourceNodes = new Map<string, { stop: () => void; gainNode: GainNode; baseGain: number; role: AudioTrackRole }>();
  private micRecorder: MediaRecorder | null = null;
  private micStream: MediaStream | null = null;
  private micChunks: Blob[] = [];
  private micStartedAt = 0;

  /** Unifies AudioStudio output with BroadcastAudioEngine so music beds, ducking & stings mix directly into MediaRecorder WebM */
  public connectExternalMixer(ctx: AudioContext, destNode: AudioNode): void {
    this.ctx = ctx;
    this.externalDestNode = destNode;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getContext(): AudioContext {
    return this.ensureContext();
  }

  public getOrCreateRecordStream(): MediaStream {
    const ctx = this.ensureContext();
    if (!this.recordDest) {
      this.recordDest = ctx.createMediaStreamDestination();
    }
    return this.recordDest.stream;
  }

  public async startMicRecording(): Promise<{ mimeType: string }> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('المتصفح لا يدعم تسجيل المايكروفون محلياً.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    const mimeType = detectSupportedAudioMime();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    this.micChunks = [];
    this.micStream = stream;
    this.micRecorder = recorder;
    this.micStartedAt = performance.now();

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this.micChunks.push(ev.data);
    };
    recorder.start(100);
    return { mimeType: recorder.mimeType || mimeType || 'audio/webm' };
  }

  public async stopMicRecording(): Promise<{ blob: Blob; durationSec: number; mimeType: string }> {
    const recorder = this.micRecorder;
    if (!recorder || recorder.state === 'inactive') {
      throw new Error('لا يوجد تسجيل جارٍ حالياً.');
    }
    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        resolve(new Blob(this.micChunks, { type: mime }));
      };
      recorder.onerror = () => reject(new Error('تعذر إنهاء التسجيل الصوتي.'));
      recorder.stop();
    });
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.micRecorder = null;
    const durationSec = Math.max(0.25, (performance.now() - this.micStartedAt) / 1000);
    return { blob, durationSec: Number(durationSec.toFixed(2)), mimeType: blob.type || 'audio/webm' };
  }

  public isRecording(): boolean {
    return !!this.micRecorder && this.micRecorder.state === 'recording';
  }

  /** Plays a royalty-free procedural asset through destination + optional WebM recording bus */
  public playProceduralAsset(
    assetId: string,
    gain = 0.65,
    loop = false,
    role: AudioTrackRole = 'bg_music',
  ): { stop: () => void } {
    const ctx = this.ensureContext();
    const asset = ROYALTY_FREE_AUDIO_LIBRARY.find((a) => a.id === assetId) ?? ROYALTY_FREE_AUDIO_LIBRARY[0];
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0, Math.min(1.5, gain)), now);
    if (this.externalDestNode) {
      masterGain.connect(this.externalDestNode);
    } else {
      masterGain.connect(ctx.destination);
    }
    if (this.recordDest) masterGain.connect(this.recordDest);

    const stoppers: Array<() => void> = [];
    const instanceId = `proc_${assetId}_${Date.now()}`;

    const schedulePattern = (startTime: number) => {
      if (assetId === 'noub_whoosh_sfx') {
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.9), ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(280, startTime);
        filter.frequency.exponentialRampToValueAtTime(2200, startTime + 0.45);
        filter.frequency.exponentialRampToValueAtTime(320, startTime + 0.9);
        filter.Q.value = 1.4;
        src.connect(filter).connect(masterGain);
        src.start(startTime);
        stoppers.push(() => { try { src.stop(); } catch { /* noop */ } });
        return;
      }

      if (assetId === 'noub_info_pop_sfx') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, startTime);
        osc.frequency.exponentialRampToValueAtTime(980, startTime + 0.08);
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.exponentialRampToValueAtTime(0.32, startTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);
        osc.connect(g).connect(masterGain);
        osc.start(startTime);
        osc.stop(startTime + 0.28);
        stoppers.push(() => { try { osc.stop(); } catch { /* noop */ } });
        return;
      }

      if (assetId === 'noub_dramatic_hit') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(110, startTime);
        osc.frequency.exponentialRampToValueAtTime(36, startTime + 0.75);
        g.gain.setValueAtTime(0.55, startTime);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + 1.4);
        osc.connect(g).connect(masterGain);
        osc.start(startTime);
        osc.stop(startTime + 1.5);
        stoppers.push(() => { try { osc.stop(); } catch { /* noop */ } });
        return;
      }

      const chordMap: Record<string, number[]> = {
        noub_opening_theme: [261.63, 329.63, 392.0, 523.25],
        noub_calm_knowledge_bed: [220.0, 261.63, 329.63, 392.0],
        noub_story_tension_bed: [196.0, 233.08, 293.66, 349.23],
        noub_tech_pulse_bed: [246.94, 293.66, 369.99, 440.0],
        noub_closing_theme: [261.63, 329.63, 392.0, 493.88],
        noub_ad_sting: [329.63, 392.0, 493.88, 659.25],
        noub_reveal_chime: [523.25, 659.25, 783.99, 1046.5],
      };
      const freqs = chordMap[assetId] ?? [220, 261.63, 329.63];
      const dur = Math.min(loop ? 8 : asset.durationSec, asset.durationSec);
      const isPulse = assetId === 'noub_tech_pulse_bed' || assetId === 'noub_opening_theme';

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const filt = ctx.createBiquadFilter();
        osc.type = isPulse && idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * (idx === 0 && assetId.includes('bed') ? 0.5 : 1), startTime);
        filt.type = 'lowpass';
        filt.frequency.value = assetId.includes('bed') ? 950 : 2200;

        const peak = assetId.includes('bed') ? 0.08 : 0.14;
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime(peak, startTime + Math.min(0.4, dur * 0.15));
        if (isPulse) {
          for (let t = 0.5; t < dur - 0.5; t += 0.5) {
            g.gain.setValueAtTime(peak * 0.55, startTime + t);
            g.gain.linearRampToValueAtTime(peak, startTime + t + 0.18);
          }
        }
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

        osc.connect(filt).connect(g).connect(masterGain);
        osc.start(startTime + idx * (assetId === 'noub_reveal_chime' || assetId === 'noub_ad_sting' ? 0.11 : 0.03));
        osc.stop(startTime + dur + 0.15);
        stoppers.push(() => { try { osc.stop(); } catch { /* noop */ } });
      });
    };

    schedulePattern(now);
    let loopTimer: ReturnType<typeof setInterval> | null = null;
    if (loop && asset.durationSec >= 2) {
      loopTimer = setInterval(() => {
        schedulePattern(ctx.currentTime);
      }, Math.min(8, asset.durationSec) * 1000);
    }

    const stop = () => {
      if (loopTimer) clearInterval(loopTimer);
      stoppers.forEach((fn) => fn());
      try { masterGain.disconnect(); } catch { /* noop */ }
      this.activeSourceNodes.delete(instanceId);
    };

    this.activeSourceNodes.set(instanceId, { stop, gainNode: masterGain, baseGain: gain, role });
    if (!loop) {
      setTimeout(() => stop(), (asset.durationSec + 0.4) * 1000);
    }
    return { stop };
  }

  /** Plays a Blob or File through the full local DSP chain (filter, 3-band EQ, compressor, normalize, fade, trim) */
  public async playBlobWithDsp(
    blob: Blob,
    dsp: AudioDspSettings,
    role: AudioTrackRole = 'host_voice',
    onEnded?: () => void,
  ): Promise<{ stop: () => void; durationSec: number }> {
    const ctx = this.ensureContext();
    const arrayBuf = await blob.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    const { start, end, effectiveDuration } = clampTrimRange(audioBuf.duration, dsp.trimStartSec, dsp.trimEndSec);

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.loop = dsp.loop;
    src.loopStart = start;
    src.loopEnd = end;
    src.playbackRate.value = Math.max(0.5, Math.min(1.75, dsp.speed));
    // Honest pitch shift via detune (100 cents per semitone)
    src.detune.value = Math.max(-1200, Math.min(1200, dsp.pitchSemitones * 100));

    let chain: AudioNode = src;
    if (dsp.noiseFilterEnabled) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 90;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 7800;
      chain.connect(hp);
      hp.connect(lp);
      chain = lp;
    }

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 200;
    eqLow.gain.value = dsp.eqLowDb;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1600;
    eqMid.Q.value = 1.1;
    eqMid.gain.value = dsp.eqMidDb;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 4800;
    eqHigh.gain.value = dsp.eqHighDb;

    chain.connect(eqLow).connect(eqMid).connect(eqHigh);
    chain = eqHigh;

    if (dsp.compressorEnabled) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;
      chain.connect(comp);
      chain = comp;
    }

    const normGain = dsp.normalizeEnabled ? computePeakNormalizeGain(audioBuf, 0.9) : 1.0;
    const finalGainValue = dsp.muted ? 0 : Math.max(0, Math.min(2.5, dsp.gain * normGain));

    const gainNode = ctx.createGain();
    const startAt = ctx.currentTime + Math.max(0, dsp.offsetSec);
    const playLen = effectiveDuration / Math.max(0.5, Math.min(1.75, dsp.speed));
    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.linearRampToValueAtTime(finalGainValue, startAt + Math.min(dsp.fadeInSec, playLen * 0.45));
    if (!dsp.loop && dsp.fadeOutSec > 0.01) {
      const fadeStart = Math.max(startAt + 0.05, startAt + playLen - Math.min(dsp.fadeOutSec, playLen * 0.45));
      gainNode.gain.setValueAtTime(finalGainValue, fadeStart);
      gainNode.gain.linearRampToValueAtTime(0.0001, startAt + playLen);
    }

    chain.connect(gainNode);
    if (this.externalDestNode) {
      gainNode.connect(this.externalDestNode);
    } else {
      gainNode.connect(ctx.destination);
    }
    if (this.recordDest) gainNode.connect(this.recordDest);

    const instanceId = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const stop = () => {
      try { src.stop(); } catch { /* noop */ }
      try { gainNode.disconnect(); } catch { /* noop */ }
      this.activeSourceNodes.delete(instanceId);
    };
    src.onended = () => {
      this.activeSourceNodes.delete(instanceId);
      onEnded?.();
    };
    this.activeSourceNodes.set(instanceId, { stop, gainNode, baseGain: finalGainValue, role });
    if (dsp.loop) src.start(startAt, start);
    else src.start(startAt, start, effectiveDuration);

    return { stop, durationSec: audioBuf.duration };
  }

  /** Smoothly ducks all active background music tracks when speech starts/stops */
  public applyDucking(voiceActive: boolean, ducking: DuckingConfig): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const rampSec = (voiceActive ? ducking.attackMs : ducking.releaseMs) / 1000;
    this.activeSourceNodes.forEach((entry) => {
      if (entry.role === 'bg_music' || entry.role === 'intro_outro') {
        const target = computeDuckedMusicGain(entry.baseGain, voiceActive, ducking);
        entry.gainNode.gain.cancelScheduledValues(now);
        entry.gainNode.gain.setValueAtTime(entry.gainNode.gain.value, now);
        entry.gainNode.gain.linearRampToValueAtTime(target, now + Math.max(0.04, rampSec));
      }
    });
  }

  public stopAll(): void {
    const entries = Array.from(this.activeSourceNodes.values());
    entries.forEach((e) => e.stop());
    this.activeSourceNodes.clear();
  }
}

export const audioStudioRuntime = new AudioStudioRuntime();
