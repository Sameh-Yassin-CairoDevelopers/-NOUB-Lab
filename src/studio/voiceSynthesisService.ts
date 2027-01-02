/**
 * Neural Voice Synthesis & Real-Audio Lip-Sync Pipeline for NOUB Studio.
 *
 * Implements Priority 2:
 * - Free Egyptian Arabic Neural Voices (`ar-EG-SalmaNeural` & `ar-EG-ShakirNeural`)
 *   with zero recurring paid API fees.
 * - Routes real voice audio through Web Audio master bus into both speaker destination
 *   AND `MediaStreamAudioDestinationNode` so `.webm` export includes real spoken sound!
 * - Drives lip-sync from actual Web Audio `AnalyserNode` RMS amplitude & timeline phonemes.
 * - STRICT INVARIANT: When voice is silent or disabled, `jawOpen === 0` strictly!
 * - Full offline & static GitHub Pages support via pre-rendered neural MP3 cache in `/audio/demos/`.
 */

import { broadcastAudio } from './audioEngine';
import { assetUrl } from '../utils/assetUrl';

export interface NeuralVoiceOption {
  id: string;
  nameAr: string;
  nameEn: string;
  gender: 'female' | 'male';
  locale: string;
  isEgyptian: boolean;
}

export const EGYPTIAN_NEURAL_VOICES: NeuralVoiceOption[] = [
  {
    id: 'ar-EG-SalmaNeural',
    nameAr: 'سلمى (مصرية — صوت إذاعي هادئ ومشرق)',
    nameEn: 'Salma (Egyptian Female · Warm Broadcast Host)',
    gender: 'female',
    locale: 'ar-EG',
    isEgyptian: true,
  },
  {
    id: 'ar-EG-ShakirNeural',
    nameAr: 'شاكر (مصري — صوت إخباري رصين وواثق)',
    nameEn: 'Shakir (Egyptian Male · Primetime Anchor)',
    gender: 'male',
    locale: 'ar-EG',
    isEgyptian: true,
  },
  {
    id: 'ar-SA-HamedNeural',
    nameAr: 'حامد (سعودي — وقور ومتمكن)',
    nameEn: 'Hamed (Saudi Male · Authoritative)',
    gender: 'male',
    locale: 'ar-SA',
    isEgyptian: false,
  },
  {
    id: 'ar-SA-ZariyahNeural',
    nameAr: 'زارية (سعودية — حوارية واثقة)',
    nameEn: 'Zariyah (Saudi Female · Engaging)',
    gender: 'female',
    locale: 'ar-SA',
    isEgyptian: false,
  },
  {
    id: 'ar-AE-FatimaNeural',
    nameAr: 'فاطمة (إماراتية — إعلامية راقية)',
    nameEn: 'Fatima (Emirati Female · Poised)',
    gender: 'female',
    locale: 'ar-AE',
    isEgyptian: false,
  },
  {
    id: 'ar-JO-TaimNeural',
    nameAr: 'تيم (أردني/شامي — حيوي وشبابي)',
    nameEn: 'Taim (Levantine Male · Dynamic)',
    gender: 'male',
    locale: 'ar-JO',
    isEgyptian: false,
  },
  {
    id: 'en-US-JennyNeural',
    nameAr: 'جيني (إنجليزية — مذيعة أخبار)',
    nameEn: 'Jenny (English US Female Anchor)',
    gender: 'female',
    locale: 'en-US',
    isEgyptian: false,
  },
  {
    id: 'en-US-GuyNeural',
    nameAr: 'جاي (إنجليزي — مقدم برامج)',
    nameEn: 'Guy (English US Male Presenter)',
    gender: 'male',
    locale: 'en-US',
    isEgyptian: false,
  },
];

export function getVoiceOption(voiceId: string): NeuralVoiceOption {
  return (
    EGYPTIAN_NEURAL_VOICES.find((v) => v.id === voiceId) ??
    (voiceId.includes('female') || voiceId.includes('Salma') || voiceId === 'Kore'
      ? EGYPTIAN_NEURAL_VOICES[0]
      : EGYPTIAN_NEURAL_VOICES[1])
  );
}

// Map persona default ttsVoice keys to free neural voices
export function resolveNeuralVoiceForPersona(
  ttsVoice: string | undefined,
  gender: 'female' | 'male',
): string {
  if (ttsVoice && ttsVoice.includes('Neural')) return ttsVoice;
  return gender === 'female' ? 'ar-EG-SalmaNeural' : 'ar-EG-ShakirNeural';
}

class VoiceSynthesisService {
  private audioBufferCache = new Map<string, AudioBuffer>();
  private activeSourceNode: AudioBufferSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private rmsDataArray: Uint8Array<ArrayBuffer> | null = null;
  private isVoiceVocalizing = false;
  private currentPlayingId: string | null = null;
  private onEndCallback: (() => void) | null = null;

  private ensureAnalyser(): AnalyserNode | null {
    const ctx = broadcastAudio.ensureContext();
    if (!ctx) return null;
    if (!this.analyserNode) {
      this.analyserNode = ctx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.25;
      this.rmsDataArray = new Uint8Array(this.analyserNode.frequencyBinCount);
      // Route Analyser into the broadcast master bus (so it flows into speaker & recordDest)
      const masterGain = broadcastAudio.getMasterGainNode();
      if (masterGain) {
        this.analyserNode.connect(masterGain);
      }
    }
    return this.analyserNode;
  }

  /**
   * Loads or synthesizes audio for a script beat.
   * Checks pre-rendered bundle -> in-memory cache -> server /api/tts.
   */
  public async loadBeatAudio(params: {
    demoId?: string;
    segIdx?: number;
    beatIdx?: number;
    breakType?: string;
    text: string;
    voiceId: string;
    pitch?: string;
    rate?: string;
  }): Promise<AudioBuffer | null> {
    const ctx = broadcastAudio.ensureContext();
    if (!ctx) return null;

    // 1. Check known pre-rendered offline audio files (guarantees static GitHub Pages playback)
    let preRenderedUrl: string | null = null;
    if (params.breakType === 'ad_4b') {
      preRenderedUrl = assetUrl('audio/demos/ad_4b_voiceover.mp3');
    } else if (params.breakType === 'ad_lambada') {
      preRenderedUrl = assetUrl('audio/demos/ad_lambada_voiceover.mp3');
    } else if (params.breakType === 'show_outro') {
      preRenderedUrl = assetUrl('audio/demos/show_outro_voiceover.mp3');
    } else if (
      params.demoId &&
      params.segIdx !== undefined &&
      params.beatIdx !== undefined
    ) {
      preRenderedUrl = assetUrl(
        `audio/demos/${params.demoId}_beat_${params.segIdx}_${params.beatIdx}.mp3`,
      );
    }

    const cacheKey = preRenderedUrl || `${params.voiceId}:${params.text}`;
    if (this.audioBufferCache.has(cacheKey)) {
      return this.audioBufferCache.get(cacheKey)!;
    }

    // Try fetching pre-rendered audio asset
    if (preRenderedUrl) {
      try {
        const resp = await fetch(preRenderedUrl);
        if (resp.ok) {
          const ab = await resp.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(ab);
          this.audioBufferCache.set(cacheKey, audioBuf);
          return audioBuf;
        }
      } catch {
        // Fallback to server /api/tts
      }
    }

    // 2. Synthesize dynamically via server /api/tts if running with Express server
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          voice: params.voiceId || 'ar-EG-SalmaNeural',
          pitch: params.pitch || '+0Hz',
          rate: params.rate || '+0%',
        }),
      });

      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        const audioBuf = await ctx.decodeAudioData(ab);
        this.audioBufferCache.set(cacheKey, audioBuf);
        return audioBuf;
      }
    } catch {
      // Server not reachable (e.g. pure static GitHub Pages)
    }

    return null;
  }

  /**
   * Plays the given AudioBuffer through the Master Broadcast Bus,
   * powering both live speakers and MediaRecorder capture, and driving AnalyserNode.
   */
  public playAudioBuffer(
    buffer: AudioBuffer,
    identifier: string,
    onProgress?: (progress01: number) => void,
    onEnded?: () => void,
  ): { stop: () => void; durationSec: number } {
    this.stopCurrentVoice();

    const ctx = broadcastAudio.ensureContext();
    if (!ctx) {
      onEnded?.();
      return { stop: () => {}, durationSec: buffer.duration };
    }
    const analyser = this.ensureAnalyser();

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (analyser) {
      source.connect(analyser);
    } else {
      const masterGain = broadcastAudio.getMasterGainNode();
      if (masterGain) source.connect(masterGain);
    }

    const dur = buffer.duration;
    const startMs = performance.now();
    this.activeSourceNode = source;
    this.isVoiceVocalizing = true;
    this.currentPlayingId = identifier;

    let ended = false;
    let animId: number | null = null;

    const cleanup = () => {
      if (ended) return;
      ended = true;
      if (animId !== null) cancelAnimationFrame(animId);
      this.isVoiceVocalizing = false;
      this.currentPlayingId = null;
      this.activeSourceNode = null;
      onEnded?.();
    };

    source.onended = cleanup;

    // Track real playback progress 0..1
    const step = () => {
      if (ended) return;
      const el = (performance.now() - startMs) / 1000;
      const p = Math.min(1, el / dur);
      onProgress?.(p);
      if (el < dur) {
        animId = requestAnimationFrame(step);
      }
    };
    animId = requestAnimationFrame(step);

    source.start(0);

    return {
      stop: () => {
        try {
          source.stop();
        } catch {
          // already stopped
        }
        cleanup();
      },
      durationSec: dur,
    };
  }

  /**
   * Returns current real-time RMS voice volume (0.0 to 1.0) measured from Web Audio Analyser.
   * Returns strictly 0.0 when voice is not playing.
   */
  public getVoiceRmsAmplitude(): number {
    if (!this.isVoiceVocalizing || !this.analyserNode || !this.rmsDataArray) {
      return 0.0;
    }

    this.analyserNode.getByteTimeDomainData(this.rmsDataArray);
    let sumSquares = 0;
    const len = this.rmsDataArray.length;
    for (let i = 0; i < len; i++) {
      const normalized = (this.rmsDataArray[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / len);
    // Scale and clamp comfortably for mouth opening
    return Math.max(0.0, Math.min(1.0, rms * 3.6));
  }

  /**
   * Strictly indicates whether authentic voice audio is currently vocalizing.
   * When this is false, presenters MUST have jawOpen === 0!
   */
  public isSpeakingActive(): boolean {
    return this.isVoiceVocalizing;
  }

  public getCurrentPlayingId(): string | null {
    return this.currentPlayingId;
  }

  public stopCurrentVoice(): void {
    if (this.activeSourceNode) {
      try {
        this.activeSourceNode.stop();
      } catch {
        // already stopped
      }
      this.activeSourceNode = null;
    }
    this.isVoiceVocalizing = false;
    this.currentPlayingId = null;
  }
}

export const voiceSynthesisService = new VoiceSynthesisService();
