/**
 * Free Browser-Native Broadcast Audio Engine for NOUB Studio.
 * - Zero cloud API calls, zero quotas, zero billing: works identically offline, on AI Studio, and on GitHub Pages.
 * - Routes crisp broadcast stings/chimes through Web Audio API (+ MediaRecorder tracks).
 * - Drives real-time anchor voice output via the browser's Web Speech API (window.speechSynthesis)
 *   with automatic male/female Arabic & English voice selection, Chrome anti-stall keepalive,
 *   synchronous gesture unlock, and word-boundary lip-sync callbacks.
 */

export interface BrowserSpeechHandle {
  stop: () => void;
}

export interface BrowserSpeechOptions {
  text: string;
  lang: 'ar' | 'en';
  gender: 'male' | 'female';
  pitch: number;
  rate: number;
  onStart: () => void;
  onBoundaryProgress: (charProgress01: number) => void;
  onEnd: () => void;
  onUnavailable?: () => void;
}

const FEMALE_VOICE_RE =
  /female|woman|hoda|salma|laila|mariam|amira|rana|sara|zineb|fatima|noor|naima|zariyah|leila|samantha|zira|hazel|susan|aria|jenny|sonia|libby|natasha/i;
const MALE_VOICE_RE =
  /male|man|shakir|naayf|tarik|tariq|maged|hani|hamdan|omar|ahmed|david|mark|daniel|george|ryan|guy|christopher|jamal|bassel/i;

class BroadcastAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private activeKeepalive: number | null = null;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeStartTimer: number | null = null;
  private activeDelayTimer: number | null = null;
  private activeFileGain: GainNode | null = null;
  private activeFileSource: AudioBufferSourceNode | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        try {
          this.cachedVoices = window.speechSynthesis.getVoices() || [];
        } catch {
          this.cachedVoices = [];
        }
      };
      refreshVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    }
  }

  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume errors prior to user gesture
      });
    }
    return this.ctx;
  }

  /** Must be called synchronously inside Play / Preview click handlers to unlock browser audio */
  unlockSpeech(): void {
    this.ensureContext();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume();
        this.cachedVoices = window.speechSynthesis.getVoices() || this.cachedVoices;
      } catch {
        // ignore
      }
    }
  }

  getRecordAudioTracks(): MediaStreamTrack[] {
    this.ensureContext();
    return this.recordDest ? this.recordDest.stream.getAudioTracks() : [];
  }

  getMasterGainNode(): GainNode | null {
    this.ensureContext();
    return this.masterGain;
  }

  playOutroChime(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 1150;
      lpf.connect(this.masterGain);

      const freqs = [261.63, 329.63, 392.0, 523.25];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.14);
        gain.gain.setValueAtTime(0.0001, now + i * 0.14);
        gain.gain.linearRampToValueAtTime(0.048, now + i * 0.14 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 1.65);
        osc.connect(gain);
        gain.connect(lpf);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 1.75);
      });
    } catch {
      // ignore
    }
  }

  getAvailableVoiceCount(lang?: 'ar' | 'en'): { total: number; matching: number } {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return { total: 0, matching: 0 };
    }
    const voices = window.speechSynthesis.getVoices() || this.cachedVoices;
    if (voices.length > 0) this.cachedVoices = voices;
    if (!lang) return { total: voices.length, matching: voices.length };
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(lang)).length;
    return { total: voices.length, matching };
  }

  pickBestVoice(lang: 'ar' | 'en', gender: 'male' | 'female'): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const latest = window.speechSynthesis.getVoices();
    const voices = latest.length > 0 ? latest : this.cachedVoices;
    if (voices.length === 0) return null;

    const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
    const pool = langVoices.length > 0 ? langVoices : voices;

    const targetRe = gender === 'female' ? FEMALE_VOICE_RE : MALE_VOICE_RE;
    const genderMatched = pool.filter((v) => targetRe.test(v.name));
    const preferredPool = genderMatched.length > 0 ? genderMatched : pool;

    // Prefer Egyptian/Saudi/Gulf Arabic or US/UK English + Natural/Neural/Google voices
    const scored = [...preferredPool].sort((a, b) => {
      const score = (v: SpeechSynthesisVoice) => {
        let s = 0;
        const n = v.name.toLowerCase();
        const l = v.lang.toLowerCase();
        if (n.includes('natural') || n.includes('neural') || n.includes('online')) s += 8;
        if (n.includes('google') || n.includes('microsoft')) s += 4;
        if (lang === 'ar') {
          if (l.includes('eg')) s += 6;
          else if (l.includes('sa') || l.includes('ae') || l.includes('jo')) s += 4;
          else if (l.startsWith('ar')) s += 2;
        } else {
          if (l.includes('en-us') || l.includes('en-gb')) s += 5;
          else if (l.startsWith('en')) s += 2;
        }
        return s;
      };
      return score(b) - score(a);
    });

    return scored[0] ?? null;
  }

  speakBrowser(opts: BrowserSpeechOptions): BrowserSpeechHandle {
    this.stopCurrent();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      opts.onUnavailable?.();
      return { stop: () => {} };
    }

    let stopped = false;
    let started = false;
    let ended = false;
    const text = opts.text.trim();

    const triggerStart = () => {
      if (stopped || started) return;
      started = true;
      opts.onStart();
    };

    const triggerEnd = () => {
      if (stopped || ended) return;
      ended = true;
      this.clearTimers();
      opts.onEnd();
    };

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }

    // Small 35ms tick after cancel() prevents Chrome from dropping the new utterance
    this.activeDelayTimer = window.setTimeout(() => {
      this.activeDelayTimer = null;
      if (stopped) return;

      try {
        const utter = new SpeechSynthesisUtterance(text);
        this.activeUtterance = utter;

        const chosenVoice = this.pickBestVoice(opts.lang, opts.gender);
        if (chosenVoice) {
          utter.voice = chosenVoice;
          utter.lang = chosenVoice.lang;
        } else {
          utter.lang = opts.lang === 'ar' ? 'ar-EG' : 'en-US';
        }

        // Crisp natural distinction between female & male studio anchors
        const genderPitchBase = opts.gender === 'female' ? 1.12 : 0.90;
        utter.pitch = Math.max(0.65, Math.min(1.5, opts.pitch * genderPitchBase));
        utter.rate = Math.max(0.7, Math.min(1.4, opts.rate));
        utter.volume = 1.0;

        utter.onstart = () => {
          triggerStart();
        };

        utter.onboundary = (ev) => {
          if (stopped) return;
          triggerStart();
          if (text.length > 0 && typeof ev.charIndex === 'number') {
            opts.onBoundaryProgress(Math.max(0.02, Math.min(0.98, ev.charIndex / text.length)));
          }
        };

        utter.onend = () => {
          triggerEnd();
        };

        utter.onerror = (ev) => {
          // If speech failed before starting, signal fallback timer cleanly
          if (!started && ev.error !== 'canceled' && ev.error !== 'interrupted') {
            this.clearTimers();
            opts.onUnavailable?.();
          }
        };

        window.speechSynthesis.speak(utter);

        // Chrome anti-pause heartbeat for long broadcast paragraphs
        this.activeKeepalive = window.setInterval(() => {
          if (stopped) return;
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          } catch {
            // ignore
          }
        }, 3500);

        // Verify speech engine actually started speaking within 580ms; if OS has zero voices
        // and engine stayed idle, hand over to silent visual fallback gracefully without frozen mouth
        this.activeStartTimer = window.setTimeout(() => {
          this.activeStartTimer = null;
          if (stopped || started) return;
          if (window.speechSynthesis.speaking) {
            triggerStart();
          } else if (!window.speechSynthesis.pending) {
            this.clearTimers();
            opts.onUnavailable?.();
          }
        }, 580);
      } catch {
        this.clearTimers();
        opts.onUnavailable?.();
      }
    }, 35);

    return {
      stop: () => {
        stopped = true;
        this.stopCurrent();
      },
    };
  }

  private clearTimers() {
    if (this.activeKeepalive !== null) {
      window.clearInterval(this.activeKeepalive);
      this.activeKeepalive = null;
    }
    if (this.activeStartTimer !== null) {
      window.clearTimeout(this.activeStartTimer);
      this.activeStartTimer = null;
    }
    if (this.activeDelayTimer !== null) {
      window.clearTimeout(this.activeDelayTimer);
      this.activeDelayTimer = null;
    }
  }

  /** Plays a soft warm felt-bell chime sting routed into both speakers and recorder */
  playIntroChime(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 1200;
      lpf.connect(this.masterGain);

      const freqs = [293.66, 369.99, 440.0];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.11);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.042, now + idx * 0.11 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 1.15);
        osc.connect(gain);
        gain.connect(lpf);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 1.25);
      });
    } catch {
      // ignore if audio unavailable
    }
  }

  /**
   * Generates a 3.4s modulated broadcast voice-band + studio ident audio signal
   * routed strictly through Web Audio masterGain -> speakers + MediaStreamAudioDestinationNode,
   * allowing deterministic empirical testing of audio track muxing inside exported .webm video.
   */
  playMuxTestSequence(): { ok: boolean; trackCount: number; sampleRate: number } {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) {
        return { ok: false, trackCount: 0, sampleRate: 0 };
      }
      const now = ctx.currentTime;
      // 1) Crisp 3-note broadcast cue
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + i * 0.16;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.6);
      });

      // 2) Syllabic vocal-range formant cadence (simulating speech band inside Web Audio stream)
      const syll = [175, 205, 190, 225, 185, 215, 195];
      syll.forEach((f, idx) => {
        const carrier = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        carrier.type = 'sawtooth';
        filter.type = 'bandpass';
        filter.frequency.value = 820 + (idx % 3) * 260;
        filter.Q.value = 2.4;

        const t0 = now + 0.78 + idx * 0.34;
        carrier.frequency.setValueAtTime(f, t0);
        carrier.frequency.linearRampToValueAtTime(f * 1.08, t0 + 0.14);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.12, t0 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

        carrier.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        carrier.start(t0);
        carrier.stop(t0 + 0.3);
      });

      return {
        ok: true,
        trackCount: this.recordDest?.stream.getAudioTracks().length ?? 0,
        sampleRate: ctx.sampleRate,
      };
    } catch {
      return { ok: false, trackCount: 0, sampleRate: 0 };
    }
  }

  setImportedAudioGain(gain: number, muted = false): void {
    if (this.activeFileGain && this.ctx) {
      const target = muted ? 0 : Math.max(0, Math.min(1.5, gain));
      this.activeFileGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }
  }

  stopImportedAudioFile(): void {
    if (this.activeFileSource) {
      try {
        this.activeFileSource.stop();
      } catch {
        // already stopped
      }
      this.activeFileSource = null;
    }
    if (this.activeFileGain) {
      try {
        this.activeFileGain.disconnect();
      } catch {
        // ignore
      }
      this.activeFileGain = null;
    }
  }

  /**
   * Decodes and plays any local WAV/MP3/OGG voiceover/music file through Web Audio masterGain,
   * supporting gain, mute, and start offsetSec while routing cleanly into exported .webm audio.
   */
  async playLocalAudioFile(
    file: File,
    onProgress?: (progress01: number) => void,
    onEnded?: () => void,
    options?: { gain?: number; offsetSec?: number; muted?: boolean },
  ): Promise<{ stop: () => void; durationSec: number } | null> {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return null;
      this.stopImportedAudioFile();
      const ab = await file.arrayBuffer();
      const buffer = await ctx.decodeAudioData(ab);
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const gainNode = ctx.createGain();
      const targetGain = options?.muted ? 0 : Math.max(0, Math.min(1.5, options?.gain ?? 1.0));
      gainNode.gain.value = targetGain;
      src.connect(gainNode);
      gainNode.connect(this.masterGain);
      this.activeFileSource = src;
      this.activeFileGain = gainNode;

      const offsetSec = Math.max(0, Math.min(buffer.duration - 0.05, options?.offsetSec ?? 0));
      const playableDur = Math.max(0.1, buffer.duration - offsetSec);
      const startedAt = performance.now();
      let stopped = false;
      let raf = 0;

      const tick = () => {
        if (stopped) return;
        const p = Math.min(1, (performance.now() - startedAt) / (playableDur * 1000));
        onProgress?.(p);
        if (p < 1) {
          raf = requestAnimationFrame(tick);
        }
      };
      raf = requestAnimationFrame(tick);

      src.onended = () => {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(raf);
        if (this.activeFileSource === src) this.activeFileSource = null;
        if (this.activeFileGain === gainNode) this.activeFileGain = null;
        onEnded?.();
      };
      src.start(0, offsetSec);

      return {
        durationSec: buffer.duration,
        stop: () => {
          if (stopped) return;
          stopped = true;
          cancelAnimationFrame(raf);
          try {
            src.stop();
          } catch {
            // already stopped
          }
          if (this.activeFileSource === src) this.activeFileSource = null;
          if (this.activeFileGain === gainNode) this.activeFileGain = null;
        },
      };
    } catch {
      return null;
    }
  }

  inspectCapabilities(): {
    voicesTotal: number;
    arabicCount: number;
    egyptianCount: number;
    pickedMaleName: string | null;
    pickedFemaleName: string | null;
    arabicVoiceNames: string[];
    supportedVideoAudioMime: string | null;
    speechSynthCapturableInMediaRecorder: boolean;
  } {
    const voices =
      typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices() || this.cachedVoices
        : [];
    const arVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'));
    const egVoices = arVoices.filter((v) => v.lang.toLowerCase().includes('eg'));
    const pickedMale = this.pickBestVoice('ar', 'male');
    const pickedFemale = this.pickBestVoice('ar', 'female');
    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=opus',
      'video/webm',
    ];
    const supportedVideoAudioMime =
      typeof MediaRecorder !== 'undefined'
        ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null
        : null;

    return {
      voicesTotal: voices.length,
      arabicCount: arVoices.length,
      egyptianCount: egVoices.length,
      pickedMaleName: pickedMale ? `${pickedMale.name} (${pickedMale.lang})` : null,
      pickedFemaleName: pickedFemale ? `${pickedFemale.name} (${pickedFemale.lang})` : null,
      arabicVoiceNames: arVoices.slice(0, 8).map((v) => `${v.name} [${v.lang}]`),
      supportedVideoAudioMime,
      speechSynthCapturableInMediaRecorder: false,
    };
  }

  stopCurrent(): void {
    this.clearTimers();
    if (this.activeUtterance) {
      this.activeUtterance.onstart = null;
      this.activeUtterance.onboundary = null;
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      this.activeUtterance = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // already stopped
      }
    }
  }
}

export const broadcastAudio = new BroadcastAudioEngine();
