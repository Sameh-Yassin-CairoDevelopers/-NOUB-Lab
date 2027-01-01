/**
 * 100% Free Browser-Native Broadcast Audio & Speech Engine for NOUB TV Studio.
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

  /** Plays a soft upscale studio chime sting routed into both speakers and recorder */
  playIntroChime(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const freqs = [392.0, 493.88, 587.33]; // G4 B4 D5 bright broadcast triad
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.085, now + idx * 0.08 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.85);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.9);
      });
    } catch {
      // ignore if audio unavailable
    }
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
