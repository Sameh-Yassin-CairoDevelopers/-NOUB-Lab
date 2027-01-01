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
    titleAr: 'مقدمة بيانو دافئة (Soft Opening)',
    titleEn: 'Warm Broadcast Piano Intro',
    category: 'music_intro',
    durationSec: 10,
    moodAr: 'هادئ ومرحّب',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Warm Felt Piano & Hall Reverb',
    bpm: 72,
  },
  {
    id: 'noub_calm_knowledge_bed',
    titleAr: 'بيانو هادئ متصل (Felt Piano · 120ث)',
    titleEn: 'Soft Evolving Felt Piano (120s)',
    category: 'music_bed',
    durationSec: 120,
    moodAr: 'ناعم جداً ومستمر دون تكرار سريع',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Felt Piano + Hall Convolver',
    bpm: 66,
  },
  {
    id: 'noub_story_tension_bed',
    titleAr: 'أوتار شرقية هادئة (Warm Strings & Harp · 120ث)',
    titleEn: 'Warm Oriental Strings & Harp (120s)',
    category: 'music_bed',
    durationSec: 120,
    moodAr: 'درامي رقيق وعاطفي هادئ',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Soft Cello Pad + Harp Plucks',
    bpm: 60,
  },
  {
    id: 'noub_tech_pulse_bed',
    titleAr: 'رودز ليلي ناعم (Soft Ambient Rhodes · 120ث)',
    titleEn: 'Soft Ambient Lounge Rhodes (120s)',
    category: 'music_bed',
    durationSec: 120,
    moodAr: 'عصري هادئ وسلس للحوار',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Warm Rhodes & Lowpass Reverb',
    bpm: 74,
  },
  {
    id: 'noub_closing_theme',
    titleAr: 'موسيقى ختام هادئة (Warm Closing)',
    titleEn: 'Warm Piano Outro',
    category: 'music_outro',
    durationSec: 10,
    moodAr: 'دافئ ومطمئن',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Warm Felt Piano & Hall Reverb',
    bpm: 68,
  },
  {
    id: 'noub_ad_sting',
    titleAr: 'فاصل موسيقي ناعم للإعلان (Soft Ad Sting)',
    titleEn: 'Soft Commercial Harp Sting',
    category: 'ad_sting',
    durationSec: 2.8,
    moodAr: 'مشرق وناعم',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Soft Harp & Bell',
  },
  {
    id: 'noub_whoosh_sfx',
    titleAr: 'انتقال هوائي خفيف (Soft Whoosh)',
    titleEn: 'Gentle Air Transition',
    category: 'transition',
    durationSec: 0.75,
    moodAr: 'انتقال ناعم جداً',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Filtered Pink-Like Breeze',
  },
  {
    id: 'noub_info_pop_sfx',
    titleAr: 'نغمة معلومة ناعمة (Soft Marimba Pop)',
    titleEn: 'Soft Wood Info Note',
    category: 'sfx',
    durationSec: 0.3,
    moodAr: 'هادئ ومنخفض الحدة',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Soft Warm Marimba Sine',
  },
  {
    id: 'noub_reveal_chime',
    titleAr: 'رنين كشف هادئ (Soft Reveal)',
    titleEn: 'Gentle Reveal Chime',
    category: 'sfx',
    durationSec: 1.4,
    moodAr: 'أنيق ومنخفض',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Soft Harp Arpeggio',
  },
  {
    id: 'noub_dramatic_hit',
    titleAr: 'نبضة تأكيد ناعمة (Soft Deep Hit)',
    titleEn: 'Soft Cinematic Swell',
    category: 'sfx',
    durationSec: 1.5,
    moodAr: 'عميق بلا حدة',
    licenseLabel: 'NOUB Original Procedural — Commercial-Safe (CC0 Eq.)',
    sourceLabel: 'Low-Passed Sub Resonance',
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
  private reverbNode: ConvolverNode | null = null;
  private reverbCtx: AudioContext | null = null;
  private bgVolumeMultiplier = 0.28;
  private sfxVolumeMultiplier = 0.32;
  private currentDuckVoiceActive = false;
  private currentDuckConfig: DuckingConfig = { ...DEFAULT_DUCKING_CONFIG };
  private activeSourceNodes = new Map<
    string,
    { stop: () => void; gainNode: GainNode; baseGain: number; role: AudioTrackRole }
  >();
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
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  /** Creates a lush stereo concert-hall impulse response lazily so felt piano & strings bloom warmly */
  private getOrCreateReverb(ctx: AudioContext): ConvolverNode {
    if (this.reverbNode && this.reverbCtx === ctx) {
      return this.reverbNode;
    }
    const len = Math.floor(ctx.sampleRate * 2.5);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      // Warm early reflections + smoothed exponential high-damped tail
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 3.1);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.72 + white * 0.28; // gentle lowpass damping on tail
        data[i] = prev * decay * 0.36;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    this.reverbNode = conv;
    this.reverbCtx = ctx;
    return conv;
  }

  public setBgMusicVolume(vol: number): void {
    this.bgVolumeMultiplier = Math.max(0, Math.min(1, vol));
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.activeSourceNodes.forEach((entry) => {
      if (entry.role === 'bg_music' || entry.role === 'intro_outro') {
        const effectiveBase = entry.baseGain * this.bgVolumeMultiplier;
        const target = computeDuckedMusicGain(
          effectiveBase,
          this.currentDuckVoiceActive,
          this.currentDuckConfig,
        );
        entry.gainNode.gain.cancelScheduledValues(now);
        entry.gainNode.gain.setValueAtTime(entry.gainNode.gain.value, now);
        entry.gainNode.gain.linearRampToValueAtTime(target, now + 0.08);
      }
    });
  }

  public getBgMusicVolume(): number {
    return this.bgVolumeMultiplier;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolumeMultiplier = Math.max(0, Math.min(1, vol));
  }

  public getSfxVolume(): number {
    return this.sfxVolumeMultiplier;
  }

  public stopCategory(target: AudioTrackRole | 'all_music'): void {
    const matches = Array.from(this.activeSourceNodes.entries()).filter(([, entry]) =>
      target === 'all_music'
        ? entry.role === 'bg_music' || entry.role === 'intro_outro'
        : entry.role === target,
    );
    matches.forEach(([, entry]) => entry.stop());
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

  /**
   * Warm felt-piano / soft Rhodes / mellow string note synthesizer routed through
   * gentle low-pass filter + hall reverb — ZERO buzzy continuous oscillators.
   */
  private playWarmAcousticNote(
    ctx: AudioContext,
    dryBus: AudioNode,
    wetBus: AudioNode,
    freq: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
    voiceType: 'felt_piano' | 'oriental_harp' | 'soft_rhodes' | 'warm_cello',
    stoppers: Array<() => void>,
  ): void {
    const noteGain = ctx.createGain();
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.Q.value = 0.55;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();
    osc2.type = 'sine';

    if (voiceType === 'warm_cello') {
      // Deep warm bowed fundamental — filtered heavily below 340Hz so zero buzz ever passes
      toneFilter.frequency.setValueAtTime(340, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      osc2Gain.gain.setValueAtTime(0.16, startTime);
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.65, durationSec * 0.28));
      noteGain.gain.setValueAtTime(peakGain * 0.85, startTime + durationSec * 0.65);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    } else if (voiceType === 'soft_rhodes') {
      // Warm Rhodes bell shimmer decaying rapidly into rounded fundamental
      toneFilter.frequency.setValueAtTime(760, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      osc2Gain.gain.setValueAtTime(0.14, startTime);
      osc2Gain.gain.exponentialRampToValueAtTime(0.02, startTime + 0.35);
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.045);
      noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.25, startTime + durationSec * 0.45);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    } else if (voiceType === 'oriental_harp') {
      // Soft nylon/oud-harp shimmer with subtle sub-octave warmth
      toneFilter.frequency.setValueAtTime(840, startTime);
      osc2.frequency.setValueAtTime(freq * 0.5, startTime);
      osc2Gain.gain.setValueAtTime(0.22, startTime);
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.028);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    } else {
      // Felt Piano: soft padded hammer transient + mellow long room tail
      toneFilter.frequency.setValueAtTime(620, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      osc2Gain.gain.setValueAtTime(0.09, startTime);
      osc2Gain.gain.exponentialRampToValueAtTime(0.015, startTime + 0.25);
      noteGain.gain.setValueAtTime(0.0001, startTime);
      noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.048);
      noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.3, startTime + durationSec * 0.42);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    }

    osc1.connect(toneFilter);
    osc2.connect(osc2Gain).connect(toneFilter);
    toneFilter.connect(noteGain);
    noteGain.connect(dryBus);
    noteGain.connect(wetBus);

    const safeStop = startTime + durationSec + 0.08;
    osc1.start(startTime);
    osc1.stop(safeStop);
    osc2.start(startTime);
    osc2.stop(safeStop);
    stoppers.push(() => {
      try {
        osc1.stop();
        osc2.stop();
      } catch {
        // already stopped
      }
    });
  }

  /** Plays a royalty-free procedural asset through destination + optional WebM recording bus */
  public playProceduralAsset(
    assetId: string,
    gain = 0.65,
    loop = false,
    role: AudioTrackRole = 'bg_music',
  ): { stop: () => void } {
    const ctx = this.ensureContext();
    const asset =
      ROYALTY_FREE_AUDIO_LIBRARY.find((a) => a.id === assetId) ?? ROYALTY_FREE_AUDIO_LIBRARY[0];
    const now = ctx.currentTime;

    const isMusicRole = role === 'bg_music' || role === 'intro_outro';
    const roleVol = isMusicRole ? this.bgVolumeMultiplier : this.sfxVolumeMultiplier;
    const effectiveBase = gain * roleVol;
    const initialGain = isMusicRole
      ? computeDuckedMusicGain(effectiveBase, this.currentDuckVoiceActive, this.currentDuckConfig)
      : Math.max(0, Math.min(1.2, effectiveBase));

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(initialGain, now);
    if (this.externalDestNode) {
      masterGain.connect(this.externalDestNode);
    } else {
      masterGain.connect(ctx.destination);
    }
    if (this.recordDest) masterGain.connect(this.recordDest);

    const reverb = this.getOrCreateReverb(ctx);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(isMusicRole ? 0.42 : 0.25, now);
    wetGain.connect(reverb);
    reverb.connect(masterGain);

    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(isMusicRole ? 0.7 : 0.85, now);
    dryGain.connect(masterGain);

    const stoppers: Array<() => void> = [];
    const instanceId = `proc_${assetId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

    // 1. Soft SFX & Transitions (low-passed, never screechy or loud)
    if (assetId === 'noub_whoosh_sfx') {
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.75), ctx.sampleRate);
      const d = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < d.length; i++) {
        const white = Math.random() * 2 - 1;
        prev = prev * 0.85 + white * 0.15;
        d[i] = prev * Math.sin((i / d.length) * Math.PI) * 0.45;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(720, now + 0.35);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.74);
      src.connect(filter).connect(masterGain);
      src.start(now);
      stoppers.push(() => {
        try {
          src.stop();
        } catch {
          // noop
        }
      });
    } else if (assetId === 'noub_info_pop_sfx') {
      this.playWarmAcousticNote(ctx, dryGain, wetGain, 523.25, now, 0.24, 0.18, 'soft_rhodes', stoppers);
      this.playWarmAcousticNote(ctx, dryGain, wetGain, 659.25, now + 0.045, 0.26, 0.12, 'soft_rhodes', stoppers);
    } else if (assetId === 'noub_dramatic_hit') {
      this.playWarmAcousticNote(ctx, dryGain, wetGain, 82.41, now, 1.4, 0.26, 'warm_cello', stoppers);
      this.playWarmAcousticNote(ctx, dryGain, wetGain, 164.81, now + 0.04, 1.2, 0.12, 'felt_piano', stoppers);
    } else if (assetId === 'noub_ad_sting' || assetId === 'noub_reveal_chime') {
      const notes =
        assetId === 'noub_ad_sting' ? [261.63, 329.63, 392.0, 493.88] : [329.63, 392.0, 493.88, 659.25];
      notes.forEach((f, idx) => {
        this.playWarmAcousticNote(
          ctx,
          dryGain,
          wetGain,
          f,
          now + idx * 0.12,
          1.45,
          0.16,
          'oriental_harp',
          stoppers,
        );
      });
    } else if (assetId === 'noub_opening_theme' || assetId === 'noub_closing_theme') {
      const isClose = assetId === 'noub_closing_theme';
      const motif = isClose
        ? [392.0, 349.23, 329.63, 293.66, 261.63]
        : [261.63, 329.63, 392.0, 440.0, 523.25];
      const stepDur = isClose ? 0.85 : 0.72;
      this.playWarmAcousticNote(ctx, dryGain, wetGain, isClose ? 130.81 : 110.0, now, 4.8, 0.16, 'warm_cello', stoppers);
      motif.forEach((f, idx) => {
        this.playWarmAcousticNote(
          ctx,
          dryGain,
          wetGain,
          f,
          now + idx * stepDur,
          2.6,
          0.22,
          'felt_piano',
          stoppers,
        );
      });
    } else {
      // 2. LONG-FORM NON-REPETITIVE EVOLVING AMBIENT MUSIC (120+ seconds without jarring loops)
      // Distinct 16-bar harmonic & melodic progressions inspired by calm cinematic & Arabic orchestral scores
      type SectionBar = { bass: number; tones: number[] };

      const feltPianoBars: SectionBar[] = [
        // A-Section: Am9 -> Fmaj7 -> Dm9 -> Em7
        { bass: 110.0, tones: [220.0, 261.63, 329.63, 392.0, 493.88] },
        { bass: 87.31, tones: [174.61, 220.0, 261.63, 329.63, 440.0] },
        { bass: 146.83, tones: [220.0, 261.63, 349.23, 392.0, 440.0] },
        { bass: 164.81, tones: [246.94, 293.66, 329.63, 392.0, 493.88] },
        // B-Section (higher lyric lift): Fmaj7 -> G6 -> Em7 -> Am9
        { bass: 174.61, tones: [261.63, 329.63, 440.0, 523.25, 392.0] },
        { bass: 98.0, tones: [196.0, 246.94, 293.66, 392.0, 440.0] },
        { bass: 164.81, tones: [246.94, 329.63, 392.0, 493.88, 329.63] },
        { bass: 110.0, tones: [220.0, 293.66, 329.63, 440.0, 392.0] },
        // C-Section (reflective resolve): Cmaj9 -> Dm7 -> Gsus4 -> Cmaj7
        { bass: 130.81, tones: [246.94, 293.66, 329.63, 392.0, 440.0] },
        { bass: 146.83, tones: [220.0, 261.63, 329.63, 349.23, 440.0] },
        { bass: 98.0, tones: [196.0, 261.63, 293.66, 392.0, 349.23] },
        { bass: 130.81, tones: [246.94, 329.63, 392.0, 493.88, 329.63] },
      ];

      // Nahawand-inspired gentle Arabic cinematic strings & harp (calm orchestral score feel)
      const orientalStringsBars: SectionBar[] = [
        // D Hijaz / Nahawand soft colors: Dm -> Gm -> EbMaj7 -> A7sus
        { bass: 146.83, tones: [220.0, 293.66, 349.23, 440.0, 523.25] },
        { bass: 98.0, tones: [196.0, 233.08, 293.66, 349.23, 440.0] },
        { bass: 155.56, tones: [233.08, 293.66, 392.0, 466.16, 349.23] },
        { bass: 110.0, tones: [220.0, 277.18, 329.63, 392.0, 349.23] },
        // Warm Middle Passage: Bbmaj7 -> C6 -> Fmaj7 -> Gm7
        { bass: 116.54, tones: [233.08, 293.66, 349.23, 440.0, 392.0] },
        { bass: 130.81, tones: [220.0, 261.63, 329.63, 392.0, 440.0] },
        { bass: 87.31, tones: [174.61, 220.0, 261.63, 329.63, 349.23] },
        { bass: 98.0, tones: [196.0, 233.08, 293.66, 349.23, 293.66] },
        // Deep Closing Breath: Dm9 -> C -> BbMaj7 -> A4
        { bass: 146.83, tones: [220.0, 261.63, 329.63, 349.23, 440.0] },
        { bass: 130.81, tones: [196.0, 261.63, 329.63, 392.0, 329.63] },
        { bass: 116.54, tones: [233.08, 293.66, 349.23, 440.0, 349.23] },
        { bass: 110.0, tones: [220.0, 261.63, 329.63, 349.23, 293.66] },
      ];

      // Soft Ambient Rhodes: Em9 -> Cmaj7 -> Am9 -> D6
      const softRhodesBars: SectionBar[] = [
        { bass: 82.41, tones: [196.0, 246.94, 293.66, 369.99, 440.0] },
        { bass: 130.81, tones: [196.0, 246.94, 329.63, 392.0, 493.88] },
        { bass: 110.0, tones: [220.0, 261.63, 329.63, 392.0, 493.88] },
        { bass: 146.83, tones: [220.0, 293.66, 369.99, 440.0, 392.0] },
        { bass: 98.0, tones: [196.0, 246.94, 293.66, 369.99, 440.0] },
        { bass: 82.41, tones: [196.0, 246.94, 329.63, 369.99, 493.88] },
        { bass: 130.81, tones: [246.94, 293.66, 329.63, 392.0, 440.0] },
        { bass: 110.0, tones: [196.0, 246.94, 329.63, 392.0, 329.63] },
      ];

      const progression =
        assetId === 'noub_story_tension_bed'
          ? orientalStringsBars
          : assetId === 'noub_tech_pulse_bed'
            ? softRhodesBars
            : feltPianoBars;

      const voiceMode =
        assetId === 'noub_story_tension_bed'
          ? 'oriental_harp'
          : assetId === 'noub_tech_pulse_bed'
            ? 'soft_rhodes'
            : 'felt_piano';

      const barDurationSec =
        assetId === 'noub_story_tension_bed' ? 4.4 : assetId === 'noub_tech_pulse_bed' ? 3.8 : 4.2;

      let barIndex = 0;
      let nextBarTime = now + 0.05;
      let stopped = false;

      const scheduleOneBar = (bIdx: number, barStart: number) => {
        const bar = progression[bIdx % progression.length];
        const cycleNum = Math.floor(bIdx / progression.length);
        // Very warm deep bass foundation breathing once every bar
        this.playWarmAcousticNote(
          ctx,
          dryGain,
          wetGain,
          bar.bass,
          barStart,
          barDurationSec * 0.96,
          0.11,
          'warm_cello',
          stoppers,
        );

        // Select 3-4 gentle spaced melody/arpeggio notes per bar — varying motif per cycle so it stays fresh over 120s+
        const patternSeed = (bIdx * 3 + cycleNum * 5) % 4;
        const noteOffsets =
          patternSeed === 0
            ? [0.0, 0.95, 2.05, 3.05]
            : patternSeed === 1
              ? [0.0, 1.35, 2.55]
              : patternSeed === 2
                ? [0.15, 1.05, 1.9, 2.95]
                : [0.0, 1.15, 2.25, 3.2];

        noteOffsets.forEach((offsetFrac, idx) => {
          const noteTime = barStart + offsetFrac * (barDurationSec / 4.2);
          const toneIdx = (idx + cycleNum + bIdx) % bar.tones.length;
          const pitchMult = cycleNum % 2 === 1 && idx === noteOffsets.length - 1 ? 2 : 1;
          this.playWarmAcousticNote(
            ctx,
            dryGain,
            wetGain,
            bar.tones[toneIdx] * (pitchMult === 2 && bar.tones[toneIdx] < 360 ? 2 : 1),
            noteTime,
            2.9,
            idx === 0 ? 0.17 : 0.125,
            voiceMode,
            stoppers,
          );
        });
      };

      // Schedule first 2 bars immediately cleanly ahead of Web Audio clock
      scheduleOneBar(barIndex++, nextBarTime);
      nextBarTime += barDurationSec;
      scheduleOneBar(barIndex++, nextBarTime);
      nextBarTime += barDurationSec;

      const lookaheadTimer = setInterval(() => {
        if (stopped) return;
        while (nextBarTime < ctx.currentTime + barDurationSec * 1.4) {
          scheduleOneBar(barIndex++, nextBarTime);
          nextBarTime += barDurationSec;
          if (!loop && barIndex * barDurationSec >= asset.durationSec) {
            break;
          }
        }
      }, 1000);

      stoppers.push(() => {
        stopped = true;
        clearInterval(lookaheadTimer);
      });
    }

    const stop = () => {
      stoppers.forEach((fn) => fn());
      try {
        dryGain.disconnect();
        wetGain.disconnect();
        masterGain.disconnect();
      } catch {
        // noop
      }
      this.activeSourceNodes.delete(instanceId);
    };

    this.activeSourceNodes.set(instanceId, { stop, gainNode: masterGain, baseGain: gain, role });
    if (!loop && !isMusicRole) {
      setTimeout(() => stop(), (asset.durationSec + 0.6) * 1000);
    } else if (!loop && isMusicRole) {
      setTimeout(() => stop(), (asset.durationSec + 1.5) * 1000);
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
    const isMusicRole = role === 'bg_music' || role === 'intro_outro';
    const roleVol = isMusicRole ? this.bgVolumeMultiplier : 1.0;
    const finalGainValue = dsp.muted ? 0 : Math.max(0, Math.min(2.5, dsp.gain * normGain));

    const gainNode = ctx.createGain();
    const scaledFinal = finalGainValue * roleVol;
    const startAt = ctx.currentTime + Math.max(0, dsp.offsetSec);
    const playLen = effectiveDuration / Math.max(0.5, Math.min(1.75, dsp.speed));
    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.linearRampToValueAtTime(scaledFinal, startAt + Math.min(dsp.fadeInSec, playLen * 0.45));
    if (!dsp.loop && dsp.fadeOutSec > 0.01) {
      const fadeStart = Math.max(startAt + 0.05, startAt + playLen - Math.min(dsp.fadeOutSec, playLen * 0.45));
      gainNode.gain.setValueAtTime(scaledFinal, fadeStart);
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
    this.currentDuckVoiceActive = voiceActive;
    this.currentDuckConfig = ducking;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const rampSec = (voiceActive ? ducking.attackMs : ducking.releaseMs) / 1000;
    this.activeSourceNodes.forEach((entry) => {
      if (entry.role === 'bg_music' || entry.role === 'intro_outro') {
        const effectiveBase = entry.baseGain * this.bgVolumeMultiplier;
        const target = computeDuckedMusicGain(effectiveBase, voiceActive, ducking);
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
